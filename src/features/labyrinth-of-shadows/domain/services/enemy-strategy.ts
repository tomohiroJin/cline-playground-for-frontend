/**
 * 敵 AI Strategy パターン
 * 敵タイプごとの振る舞いを分離する
 */
import type { Enemy, Entity, KeyCall } from '../types';
import type { GameEvent } from '../game-events';
import { createSoundEvent, createEnemyAlertEvent } from '../game-events';
import { normAngle } from './geometry';
import { distance } from '../../../../shared/utils/math-utils';
import { mazeService } from './maze-service';
import { bfsPath } from './pathfinding';
import { canSeePlayer, hasLineOfSight } from './vision';
import { GAME_BALANCE } from '../constants';

const {
  PATH_RECALC_INTERVAL,
  TELEPORT_COOLDOWN,
  TELEPORT_QUIET_RATE,
  WARP_WARNING,
  WARP_CLEARANCE,
  FADE_GRACE,
  FADE_DURATION,
  TELEPORT_CHASE_RANGE,
  WANDERER_SPEED_MULTIPLIER,
  TELEPORTER_CHASE_SPEED_MULTIPLIER,
  TELEPORTER_PATROL_SPEED_MULTIPLIER,
  TELEPORT_MIN_DISTANCE,
  TELEPORT_MAX_DISTANCE,
  PATH_NODE_REACH_DISTANCE,
  FOV_ANGLE,
  LOSE_SIGHT_GRACE,
  LAST_SEEN_REACH_DISTANCE,
  SEARCH_PULL_DISTANCE,
} = GAME_BALANCE.enemy;

/** 半径付きの音源。radius 内の敵が捜索状態で反応する */
export interface NoiseSource {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/** 敵AI更新のパラメータ */
export interface EnemyUpdateParams {
  readonly enemy: Enemy;
  readonly playerX: number;
  readonly playerY: number;
  readonly isPlayerHiding: boolean;
  /** 走っているか（省略時は false）。足音はテレポート型を早く呼ぶ */
  readonly isPlayerSprinting?: boolean;
  readonly maze: number[][];
  /** 隠れ場所を壁とみなした迷路（省略時は maze） */
  readonly searchMaze?: number[][];
  readonly enemySpeed: number;
  readonly dt: number;
  readonly gameTime: number;
  readonly randomFn: () => number;
  /** 敵の発見可能距離（難易度依存） */
  readonly sightRange: number;
  /** 捜索状態の持続時間 ms（難易度依存） */
  readonly searchDuration: number;
  /** このフレームに発生した音源（石の着地・罠の作動）。未発生なら undefined */
  readonly noise?: NoiseSource;
}

/** 敵AI更新の結果 */
export interface EnemyUpdateResult {
  readonly events: readonly GameEvent[];
}

/** 敵 AI Strategy インターフェース */
export interface EnemyStrategy {
  update(params: EnemyUpdateParams): EnemyUpdateResult;
}

/** dir 方向へ速度分移動する。壁なら方向転換して失敗を返す */
const tryMove = (
  e: Enemy,
  maze: number[][],
  speed: number,
  dt: number,
  randomFn: () => number
): boolean => {
  const nx = e.x + Math.cos(e.dir) * speed * dt;
  const ny = e.y + Math.sin(e.dir) * speed * dt;
  if (mazeService.isWalkable(maze, nx, ny)) {
    e.x = nx;
    e.y = ny;
    return true;
  }
  e.dir += Math.PI * 0.5 + randomFn() * 0.5;
  return false;
};

/** ランダムに向きを揺らしながら歩く（巡回・捜索の基本動作） */
const wanderMove = (
  e: Enemy,
  maze: number[][],
  speed: number,
  dt: number,
  randomFn: () => number
): void => {
  e.dir += (randomFn() - 0.5) * 0.055;
  tryMove(e, maze, speed, dt, randomFn);
};

/** 目標地点の方向へ滑らかに旋回する */
const steerToward = (e: Enemy, targetX: number, targetY: number, rate: number): void => {
  e.dir += normAngle(Math.atan2(targetY - e.y, targetX - e.x) - e.dir) * rate;
};

/** BFS パスに沿って移動する（パスが空なら直接旋回） */
const followPath = (
  e: Enemy,
  maze: number[][],
  targetX: number,
  targetY: number,
  speed: number,
  dt: number,
  randomFn: () => number
): void => {
  if (e.path.length > 0) {
    const next = e.path[0];
    if (distance(e.x, e.y, next.x, next.y) < PATH_NODE_REACH_DISTANCE) e.path.shift();
    if (e.path.length > 0) {
      const target = e.path[0];
      e.dir = Math.atan2(target.y - e.y, target.x - e.x);
    }
  } else {
    steerToward(e, targetX, targetY, 0.045);
  }
  tryMove(e, maze, speed, dt, randomFn);
};

/**
 * 追っていない敵が歩く迷路。隠れ場所には踏み込まない。
 * すでにその中にいるか、目撃地点がその中なら、ふつうの迷路を歩く
 */
const mazeForSearch = ({ enemy: e, maze, searchMaze = maze }: EnemyUpdateParams): number[][] => {
  const isOpen = (x: number, y: number) => x < 0 || mazeService.isWalkable(searchMaze, x, y);
  return isOpen(e.x, e.y) && isOpen(e.lastSeenX, e.lastSeenY) ? searchMaze : maze;
};

/** 直線の旋回移動だと壁を回り込めず張り付くため、BFS 経路をたどって目撃地点へ向かう */
const walkToLastSeen = (params: EnemyUpdateParams, speed: number): void => {
  const { enemy: e, dt, gameTime, randomFn } = params;
  const maze = mazeForSearch(params);
  if (gameTime - e.pathTime > PATH_RECALC_INTERVAL) {
    e.path = bfsPath(maze, e.x, e.y, e.lastSeenX, e.lastSeenY);
    if (e.path.length === 0) e.path = bfsPath(params.maze, e.x, e.y, e.lastSeenX, e.lastSeenY);
    e.pathTime = gameTime;
  }
  followPath(e, maze, e.lastSeenX, e.lastSeenY, speed, dt, randomFn);
};

/**
 * 鍵の音に気づいた追跡型の移動。
 * 鍵が鳴っている間は持ち主を追い、隠れられて音がやんだら鍵のあった場所へ向かう。
 * 着いたら、そこから捜索の時間を数え始める
 */
const walkByKeyCall = (params: EnemyUpdateParams, call: KeyCall): void => {
  const { enemy: e, enemySpeed, dt, isPlayerHiding, playerX, playerY } = params;
  call.noiseLeft -= dt;
  if (call.wait > 0) {
    call.wait -= dt;
    return;
  }
  const hears = call.noiseLeft > 0 && !isPlayerHiding;
  [e.lastSeenX, e.lastSeenY] = hears ? [playerX, playerY] : [call.key.x, call.key.y];
  if (hears || distance(e.x, e.y, call.key.x, call.key.y) > SEARCH_PULL_DISTANCE) {
    walkToLastSeen(params, hears ? call.noiseSpeed : enemySpeed);
    return;
  }
  call.phase = 'searching';
  e.searchTimer = GAME_BALANCE.keyCall.SEARCH_DURATION;
};

/** 疑った隠れ場所へ向かい、手前で立ち止まって覗き込む。覗き終えたら true */
const walkToInspect = (params: EnemyUpdateParams, call: KeyCall, spot: Entity): boolean => {
  const { enemy: e, maze, enemySpeed, dt } = params;
  const isInFront = distance(e.x, e.y, spot.x, spot.y) <= GAME_BALANCE.keyCall.INSPECT_DISTANCE
    && hasLineOfSight(maze, e.x, e.y, spot.x, spot.y);
  if (!isInFront) {
    [e.lastSeenX, e.lastSeenY] = [spot.x, spot.y];
    walkToLastSeen(params, enemySpeed);
    return false;
  }
  e.dir = Math.atan2(spot.y - e.y, spot.x - e.x);
  call.stareLeft -= dt;
  return call.stareLeft <= 0;
};

/** 捜しても見つからなかった影は闇に消え、しばらくして元いた場所に現れる */
const vanish = (e: Enemy, call: KeyCall, gameTime: number): void => {
  e.active = false;
  e.actTime = gameTime + GAME_BALANCE.keyCall.VANISH_DURATION;
  [e.x, e.y] = [call.home.x, call.home.y];
  e.keyCall = undefined;
};

/** 発見時の共通処理: chase へ遷移して警戒音とアラートを発行する */
const enterChase = (e: Enemy, playerX: number, playerY: number, events: GameEvent[]): void => {
  e.aiState = 'chase';
  e.lastSeenX = playerX;
  e.lastSeenY = playerY;
  e.loseSightTimer = 0;
  e.path = [];
  e.pathTime = -PATH_RECALC_INTERVAL; // 次フレームで即パス再計算させる
  events.push(createSoundEvent('alert', 0.35), createEnemyAlertEvent('spotted', e.x, e.y));
};

/** 音源が反応半径内なら捜索状態へ遷移する */
const respondToNoise = (e: Enemy, params: EnemyUpdateParams): boolean => {
  const { noise, searchDuration } = params;
  if (!noise) return false;
  if (distance(e.x, e.y, noise.x, noise.y) > noise.radius) return false;
  e.aiState = 'search';
  // 新しい音に気を取られ、鍵の音も疑った隠れ場所も忘れる。音のした所を捜し終えると闇に消える
  e.keyCall = e.keyCall && !e.keyCall.relentless
    ? { ...e.keyCall, phase: 'coming', wait: 0, noiseLeft: 0, key: { x: noise.x, y: noise.y }, inspect: undefined }
    : undefined;
  e.lastSeenX = noise.x;
  e.lastSeenY = noise.y;
  e.searchTimer = searchDuration;
  e.path = [];
  e.pathTime = -PATH_RECALC_INTERVAL; // 次フレームで即パス再計算させる（古い chase 経路を持ち越さない）
  return true;
};

/** 徘徊型AI: ランダムに巡回、プレイヤーを追跡しない */
export class WandererStrategy implements EnemyStrategy {
  update(params: EnemyUpdateParams): EnemyUpdateResult {
    const { enemy: e, enemySpeed, dt, randomFn } = params;

    e.dir += (randomFn() - 0.5) * 0.04;
    if (randomFn() < 0.002) {
      e.dir += Math.PI * (0.5 + randomFn() * 0.5);
    }

    tryMove(e, mazeForSearch(params), enemySpeed * WANDERER_SPEED_MULTIPLIER, dt, randomFn);

    return { events: [] };
  }
}

/** 追跡型AI: 巡回→追跡→捜索の状態機械。視野角＋壁遮蔽で発見する */
export class ChaserStrategy implements EnemyStrategy {
  update(params: EnemyUpdateParams): EnemyUpdateResult {
    switch (params.enemy.aiState) {
      case 'chase':
        return this.updateChase(params);
      case 'search':
        return this.updateSearch(params);
      default:
        return this.updatePatrol(params);
    }
  }

  private canSee(params: EnemyUpdateParams): boolean {
    const { enemy: e, playerX, playerY, isPlayerHiding, maze, sightRange } = params;
    // 直前まで見えていた相手は、目の前で隠れても見失わない。一度視線を切ってから隠れれば見つからない
    const watching = e.aiState === 'chase' && (e.loseSightTimer === 0 || !!e.keyCall?.hasFound);
    return canSeePlayer({
      maze,
      enemyX: e.x,
      enemyY: e.y,
      enemyDir: e.dir,
      playerX,
      playerY,
      isPlayerHiding: isPlayerHiding && !watching,
      sightRange,
      fovAngle: e.keyCall?.hasFound ? Math.PI * 2 : FOV_ANGLE,
    });
  }

  private updatePatrol(params: EnemyUpdateParams): EnemyUpdateResult {
    const { enemy: e, playerX, playerY, enemySpeed, dt, randomFn } = params;
    const events: GameEvent[] = [];
    if (this.canSee(params)) {
      enterChase(e, playerX, playerY, events);
      return { events };
    }
    if (respondToNoise(e, params)) return { events };
    wanderMove(e, mazeForSearch(params), enemySpeed * 0.5, dt, randomFn);
    return { events };
  }

  private updateChase(params: EnemyUpdateParams): EnemyUpdateResult {
    const { enemy: e, playerX, playerY, maze, enemySpeed, dt, gameTime, randomFn, searchDuration } =
      params;
    const events: GameEvent[] = [];
    if (e.keyCall) e.keyCall.noiseLeft -= dt;

    if (this.canSee(params)) {
      e.lastSeenX = playerX;
      e.lastSeenY = playerY;
      e.loseSightTimer = 0;
    } else {
      e.loseSightTimer += dt;
      const reached = distance(e.x, e.y, e.lastSeenX, e.lastSeenY) < LAST_SEEN_REACH_DISTANCE;
      if (reached || e.loseSightTimer > LOSE_SIGHT_GRACE) {
        e.aiState = 'search';
        // 鍵がまだ鳴っていれば、見失っても音を頼りに追い続ける
        if (e.keyCall) Object.assign(e.keyCall, { phase: 'coming', hasFound: false });
        e.searchTimer = searchDuration;
        e.path = [];
        e.pathTime = -PATH_RECALC_INTERVAL; // 次フレームで即パス再計算させる（古い chase 経路を持ち越さない）
        events.push(createEnemyAlertEvent('searching', e.x, e.y));
        return { events };
      }
    }

    if (gameTime - e.pathTime > PATH_RECALC_INTERVAL) {
      e.path = bfsPath(maze, e.x, e.y, e.lastSeenX, e.lastSeenY);
      e.pathTime = gameTime;
    }
    const speed = e.keyCall && e.keyCall.noiseLeft > 0 ? e.keyCall.noiseSpeed : enemySpeed;
    followPath(e, maze, e.lastSeenX, e.lastSeenY, speed, dt, randomFn);
    return { events };
  }

  /** 捜すのをやめる。鍵の音で来た影は、闇に消える */
  private giveUp({ enemy: e, gameTime }: EnemyUpdateParams, events: GameEvent[]): void {
    if (e.keyCall) {
      vanish(e, e.keyCall, gameTime);
      events.push({ type: 'ENEMY_VANISHED' });
    }
    e.aiState = 'patrol';
    e.lastSeenX = -1;
    e.lastSeenY = -1;
  }

  private updateSearch(params: EnemyUpdateParams): EnemyUpdateResult {
    const { enemy: e, playerX, playerY, enemySpeed, dt, randomFn } = params;
    const events: GameEvent[] = [];

    if (this.canSee(params)) {
      enterChase(e, playerX, playerY, events);
      return { events };
    }
    respondToNoise(e, params); // 新しい音で捜索先を更新（search のまま）

    if (e.keyCall?.phase === 'inspecting' && e.keyCall.inspect) {
      const spot = e.keyCall.inspect;
      if (!walkToInspect(params, e.keyCall, spot)) return { events };
      if (distance(playerX, playerY, spot.x, spot.y) <= GAME_BALANCE.hiding.SPOT_RADIUS) {
        e.keyCall.hasFound = true;
        enterChase(e, playerX, playerY, events);
      } else {
        this.giveUp(params, events);
      }
      return { events };
    }
    if (e.keyCall?.phase === 'coming') {
      walkByKeyCall(params, e.keyCall);
      return { events };
    }

    e.searchTimer -= dt;
    if (e.searchTimer <= 0) {
      if (e.keyCall?.inspect) {
        e.keyCall.phase = 'inspecting';
        e.keyCall.stareLeft = GAME_BALANCE.keyCall.STARE_DURATION;
        e.pathTime = -PATH_RECALC_INTERVAL;
        events.push({ type: 'ENEMY_INSPECTS' });
      } else if (e.keyCall?.relentless) {
        e.keyCall.phase = 'coming';
      } else {
        this.giveUp(params, events);
      }
      return { events };
    }

    // 目撃地点の周辺に留まる: 離れたら引き戻し、近くではうろつく
    if (distance(e.x, e.y, e.lastSeenX, e.lastSeenY) > SEARCH_PULL_DISTANCE) {
      walkToLastSeen(params, enemySpeed * 0.7);
    } else {
      wanderMove(e, mazeForSearch(params), enemySpeed * 0.7, dt, randomFn);
    }
    return { events };
  }
}

/**
 * テレポート型AI: 足音を聞きつけて近くへ跳び、短い距離だけ追う。
 * 走るほど早く跳び、隠れている間は跳ばない。小石や鈴の音がすれば、どこにいてもそちらへ跳ぶ
 */
export class TeleporterStrategy implements EnemyStrategy {
  /** 次に跳ぶ先を決める。足音なら、プレイヤーから少し離れた所になる */
  private chooseWarp({ enemy: e, playerX, playerY, isPlayerHiding, isPlayerSprinting, maze, dt, noise, randomFn }: EnemyUpdateParams): Entity | undefined {
    if (noise) return noise;
    if (e.warp || isPlayerHiding) return undefined;
    e.teleportCooldown -= dt * (isPlayerSprinting ? 1 : TELEPORT_QUIET_RATE);
    if (e.teleportCooldown > 0) return undefined;
    // 注入された randomFn を渡し、テレポート先選定を再現可能にする（Math.random 依存を排除）
    return mazeService.getEmptyCells(maze, randomFn)
      .map(c => ({ x: c.x + 0.5, y: c.y + 0.5 }))
      .find(c => {
        const d = distance(c.x, c.y, playerX, playerY);
        return d > TELEPORT_MIN_DISTANCE && d < TELEPORT_MAX_DISTANCE;
      });
  }

  /** 歪みの残り時間を進め、時間が来たら跳ぶ。プレイヤーがすぐそばにいる間は待つ */
  private updateWarp({ enemy: e, playerX, playerY, dt }: EnemyUpdateParams, events: GameEvent[]): void {
    if (!e.warp) return;
    e.warp.left -= dt;
    if (e.warp.left > 0 || distance(e.warp.x, e.warp.y, playerX, playerY) < WARP_CLEARANCE) return;
    Object.assign(e, { x: e.warp.x, y: e.warp.y, warp: undefined, aiState: 'patrol', teleportCooldown: TELEPORT_COOLDOWN });
    events.push(createSoundEvent('teleport', 0.3));
  }

  /** 見失うと薄れて消え、しばらくして、プレイヤーから遠い所に戻る */
  private fade({ enemy: e, playerX, playerY, maze, gameTime, randomFn }: EnemyUpdateParams): void {
    const far = mazeService.getEmptyCells(maze, randomFn)
      .find(c => distance(c.x + 0.5, c.y + 0.5, playerX, playerY) > TELEPORT_MAX_DISTANCE);
    if (far) [e.x, e.y] = [far.x + 0.5, far.y + 0.5];
    Object.assign(e, {
      active: false, actTime: gameTime + FADE_DURATION, aiState: 'patrol', warp: undefined,
      loseSightTimer: 0, teleportCooldown: TELEPORT_COOLDOWN,
    } satisfies Partial<Enemy>);
  }

  update(params: EnemyUpdateParams): EnemyUpdateResult {
    const { enemy: e, playerX, playerY, isPlayerHiding, maze, enemySpeed, dt, noise, randomFn } = params;
    const events: GameEvent[] = [];

    const target = this.chooseWarp(params);
    if (target) {
      e.warp = { x: target.x, y: target.y, left: WARP_WARNING };
      events.push({ type: 'ENEMY_WARPING', byNoise: !!noise }, createSoundEvent('warp', 0.3));
    }
    this.updateWarp(params, events);
    const d = distance(playerX, playerY, e.x, e.y);

    // 追っている最中に隠れても見失わない（追跡型と同じ規則）
    const canChase =
      (!isPlayerHiding || e.aiState === 'chase') &&
      d < TELEPORT_CHASE_RANGE &&
      hasLineOfSight(maze, e.x, e.y, playerX, playerY);
    const wasChasing = e.aiState === 'chase';
    if (canChase) e.loseSightTimer = 0;
    else if (wasChasing) e.loseSightTimer += dt;
    // 見失っても、しばらくは最後の向きへ漂う。見つけ直せなければ、薄れて消える
    if (wasChasing && e.loseSightTimer > FADE_GRACE) {
      this.fade(params);
      events.push({ type: 'ENEMY_FADED' });
      return { events };
    }
    e.aiState = canChase || wasChasing ? 'chase' : 'patrol';
    if (canChase) {
      e.dir = Math.atan2(playerY - e.y, playerX - e.x);
      const nx = e.x + Math.cos(e.dir) * enemySpeed * TELEPORTER_CHASE_SPEED_MULTIPLIER * dt;
      const ny = e.y + Math.sin(e.dir) * enemySpeed * TELEPORTER_CHASE_SPEED_MULTIPLIER * dt;
      if (mazeService.isWalkable(maze, nx, ny)) {
        e.x = nx;
        e.y = ny;
      }
    } else {
      e.dir += (randomFn() - 0.5) * 0.04;
      const nx = e.x + Math.cos(e.dir) * enemySpeed * TELEPORTER_PATROL_SPEED_MULTIPLIER * dt;
      const ny = e.y + Math.sin(e.dir) * enemySpeed * TELEPORTER_PATROL_SPEED_MULTIPLIER * dt;
      if (mazeService.isWalkable(maze, nx, ny)) {
        e.x = nx;
        e.y = ny;
      } else {
        e.dir += Math.PI * 0.5 + randomFn() * 0.5;
      }
    }

    return { events };
  }
}

/** 敵タイプに応じた Strategy を返すファクトリ */
const strategies: Record<string, EnemyStrategy> = {
  wanderer: new WandererStrategy(),
  chaser: new ChaserStrategy(),
  teleporter: new TeleporterStrategy(),
};

export const getEnemyStrategy = (type: string): EnemyStrategy => {
  return strategies[type] ?? strategies.wanderer;
};
