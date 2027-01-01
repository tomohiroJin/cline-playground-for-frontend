import { CONFIG } from '../domain/config';
import { CONTENT } from '../domain/content';
import type { GameState, Enemy, EnemyAlert, Item, ToolType } from '../domain/types';
import { normAngle } from '../domain/services/geometry';
import { clamp, distance } from '../../../shared/utils/math-utils';
import { mazeService } from '../domain/services/maze-service';
import type { AudioPort } from './ports/audio-port';
import { GAME_BALANCE } from '../domain/constants';
import { isPlayerNearItem, isPlayerNearExit, isPlayerCollidingEnemy } from '../domain/services/collision';
import { calculateKeyScore, calculateScoreBreakdown, calculateCombo } from '../domain/services/scoring';
import { getEnemyStrategy } from '../domain/services/enemy-strategy';
import { isByCandle, isSheltered, TOOL_TYPES } from '../domain/services/tools';
import { OMENS } from '../domain/omens';
import { callChasersToKey, findSuspectedSpot, rejoinPursuit, startEscape } from '../domain/services/key-call';
import { capEnemySpeed } from '../domain/services/speed';
import { findHitCause } from '../domain/services/hit-cause';
import { chooseDropCell } from '../domain/services/key-drop';
import { resolveKnockback } from '../domain/services/knockback';
import type { NoiseSource } from '../domain/services/enemy-strategy';
import type { GameEvent } from '../domain/game-events';

const isTool = (type: Item['type']): type is ToolType => TOOL_TYPES.some(t => t === type);

// ==================== GAME LOGIC ====================
export const createGameLogic = (audioService: AudioPort) => ({
  updateHiding(g: GameState, wantHide: boolean, dt: number) {
    const inSpot = isSheltered(g);
    if (inSpot && !g.hideSpotIntroduced) {
      g.hideSpotIntroduced = true;
      g.msg = '🙈 青い光の中なら隠れられる！';
      g.msgTimer = CONFIG.timing.msgDuration;
    } else if (wantHide && !inSpot && g.msgTimer <= 0) {
      g.msg = '🙈 ここでは隠れられない！ 青い光の中へ';
      g.msgTimer = GAME_BALANCE.timing.LOCKED_MESSAGE_DURATION;
    }

    if (wantHide && inSpot && g.energy > CONFIG.hiding.minEnergy) {
      g.hiding = true;
      if (!isByCandle(g)) g.energy = Math.max(0, g.energy - dt * CONFIG.hiding.drainRate);
    } else {
      g.hiding = false;
      g.energy = Math.min(100, g.energy + dt * CONFIG.hiding.rechargeRate);
    }
  },

  updateSprinting(g: GameState, wantSprint: boolean, dt: number) {
    g.sprinting = wantSprint && !g.hiding && g.player.stamina > 5;
    const rate = g.sprinting ? -CONFIG.stamina.drainRate : CONFIG.stamina.rechargeRate;
    g.player.stamina = clamp(g.player.stamina + dt * rate, 0, 100);
  },

  updatePlayer(
    g: GameState,
    input: {
      left: boolean;
      right: boolean;
      forward: boolean;
      backward: boolean;
      strafeLeft?: boolean;
      strafeRight?: boolean;
    },
    dt: number
  ) {
    if (g.hiding) return false;

    const { rotSpeed, moveSpeed, radius, sprintMult } = CONFIG.player;
    const speedMult = g.sprinting ? sprintMult : 1;
    const boostMult = g.speedBoost > 0 ? CONFIG.items.speedBoostMult : 1;
    const speed = moveSpeed * speedMult * boostMult;

    if (input.left) g.player.angle -= rotSpeed * dt;
    if (input.right) g.player.angle += rotSpeed * dt;

    let dx = 0,
      dy = 0,
      moved = false;
    if (input.forward) {
      dx = Math.cos(g.player.angle) * speed * dt;
      dy = Math.sin(g.player.angle) * speed * dt;
      moved = true;
    }
    if (input.backward) {
      dx = -Math.cos(g.player.angle) * speed * dt * 0.5;
      dy = -Math.sin(g.player.angle) * speed * dt * 0.5;
      moved = true;
    }
    // ストレイフ（進行方向に対する横移動）: 右 = angle+90° 方向。左右同時押しは相殺
    const side = (input.strafeRight ? 1 : 0) - (input.strafeLeft ? 1 : 0);
    if (side !== 0) {
      const strafeSpeed = speed * GAME_BALANCE.player.STRAFE_SPEED_MULTIPLIER * side;
      dx += Math.cos(g.player.angle + Math.PI / 2) * strafeSpeed * dt;
      dy += Math.sin(g.player.angle + Math.PI / 2) * strafeSpeed * dt;
      moved = true;
    }

    if (mazeService.isWalkable(g.maze, g.player.x + dx + (dx > 0 ? radius : -radius), g.player.y))
      g.player.x += dx;
    if (mazeService.isWalkable(g.maze, g.player.x, g.player.y + dy + (dy > 0 ? radius : -radius)))
      g.player.y += dy;

    this.updateExplored(g);
    return moved;
  },

  updateExplored(g: GameState) {
    const px = Math.floor(g.player.x),
      py = Math.floor(g.player.y);
    for (let ox = -1; ox <= 1; ox++)
      for (let oy = -1; oy <= 1; oy++) g.explored[`${px + ox},${py + oy}`] = true;
  },

  revealMap(g: GameState, cx: number, cy: number) {
    const r = CONFIG.items.mapRevealRadius;
    for (let ox = -r; ox <= r; ox++)
      for (let oy = -r; oy <= r; oy++) g.explored[`${cx + ox},${cy + oy}`] = true;
  },

  updateItems(g: GameState): NoiseSource | undefined {
    let trapNoise: NoiseSource | undefined;
    for (const item of g.items) {
      // 罠だけ狭い発動半径にして、壁に寄れば（横移動で）踏まずに通過できるようにする
      const radius =
        item.type === 'trap'
          ? GAME_BALANCE.collision.TRAP_PICKUP_DISTANCE
          : GAME_BALANCE.collision.ITEM_PICKUP_DISTANCE;
      if (item.got || !isPlayerNearItem(g.player.x, g.player.y, item.x, item.y, radius)) continue;
      // 小石は満杯なら拾わずフィールドに残す
      if (item.type === 'stone' && g.stones >= GAME_BALANCE.stone.MAX_COUNT) continue;
      // 道具は1つしか持てない。使えば手が空き、そのまま拾える
      if (isTool(item.type) && g.tool) {
        if (g.msgTimer <= 0) {
          g.msg = `${CONTENT.items[item.type].emoji} 手がふさがっている。${CONTENT.items[g.tool].name}を使えば拾える（E）`;
          g.msgTimer = GAME_BALANCE.timing.LOCKED_MESSAGE_DURATION;
        }
        continue;
      }

      item.got = true;
      const wasEscaping = g.escaping;
      switch (item.type) {
        case 'key': {
          if (item.dropped) {
            // 落とした鍵の拾い直し: 進行だけ戻し、スコア/コンボは与えない
            // （被弾→再回収での純増・コンボ稼ぎを防ぐ）
            g.keys++;
            g.msg = `🔑 落とした鍵を拾い直した (${g.keys}/${g.reqKeys})`;
            audioService.play('key', 0.45);
            this.wakeShadows(g);
            break;
          }
          g.combo = calculateCombo(g.combo, g.gTime, g.lastKeyTime);
          g.lastKeyTime = g.gTime;
          const bonus = calculateKeyScore(g.combo);
          g.keys++;
          g.score += bonus;
          g.msg = `🔑 鍵を入手！ +${bonus}pt (${g.keys}/${g.reqKeys})`;
          audioService.play('key', 0.45);
          if (this.wakeShadows(g)) break;
          if (callChasersToKey(g)) {
            g.msg += findSuspectedSpot(g)
              ? '\n👁️ 影は、近くの青い光も覗きに来る…'
              : '\n👁️ 何かが気づいた…';
            audioService.play('keyEcho', 0.6);
          }
          break;
        }
        case 'trap':
          if (item.content && item.content !== 'noise') {
            this.openBox(g, item, item.content);
            break;
          }
          g.combo = 0;
          // アイテム座標はセル整数なので中心 (+0.5) を音源にする
          trapNoise = {
            x: item.x + 0.5,
            y: item.y + 0.5,
            radius: GAME_BALANCE.trap.NOISE_RADIUS * OMENS[g.omen].noise,
          };
          g.msg = '📦 罠だ！大きな音が鳴り響く…！';
          audioService.play('trap', 0.6);
          break;
        case 'heal':
          if (g.lives < g.maxLives) {
            g.lives++;
            g.msg = '💊 回復薬！ ライフ+1';
          } else {
            g.score += GAME_BALANCE.scoring.HEAL_FULL_BONUS;
            g.msg = `💊 体力満タン！ +${GAME_BALANCE.scoring.HEAL_FULL_BONUS}pt`;
          }
          audioService.play('heal', 0.4);
          break;
        case 'speed':
        case 'candle':
        case 'ward':
        case 'bell':
          this.takeTool(g, item.type);
          audioService.play('speed', 0.3);
          break;
        case 'map':
          this.revealMap(g, item.x, item.y);
          g.enemyRevealTimer = GAME_BALANCE.items.ENEMY_REVEAL_DURATION;
          g.msg = '🗺️ 地図を発見！ 周囲の地形と敵の位置が見える！';
          audioService.play('mapReveal', 0.4);
          break;
        case 'stone':
          g.stones++;
          g.msg = `🪨 小石を拾った (${g.stones}/${GAME_BALANCE.stone.MAX_COUNT})`;
          audioService.play('stoneLand', 0.2);
          break;
      }
      g.msgTimer = g.escaping !== wasEscaping
        ? GAME_BALANCE.timing.ESCAPE_MESSAGE_DURATION
        : CONFIG.timing.msgDuration;
    }
    return trapNoise;
  },

  takeTool(g: GameState, tool: ToolType): void {
    g.tool = tool;
    g.msg = `${CONTENT.items[tool].emoji} ${CONTENT.items[tool].name}（E）\n${CONTENT.tools[tool]}`;
  },

  /** 罠ではない箱を開ける。手がふさがっていれば、道具は箱のあった所に残る */
  openBox(g: GameState, box: Item, content: ToolType | 'stones'): void {
    audioService.play('speed', 0.3);
    if (content === 'stones') {
      const count = Math.min(GAME_BALANCE.box.STONES, GAME_BALANCE.stone.MAX_COUNT - g.stones);
      g.stones += count;
      g.msg = `📦 当たりだ！ 🪨 小石を${count}個手に入れた`;
      return;
    }
    if (g.tool) {
      Object.assign(box, { type: content, got: false, content: undefined });
      g.msg = `📦 当たりだ！ ${CONTENT.items[content].emoji} ${CONTENT.items[content].name}が入っていた`;
      return;
    }
    this.takeTool(g, content);
    g.msg = `📦 当たりだ！\n${g.msg}`;
  },

  /** 鍵がそろったら、影をすべて目覚めさせて逃走を始める。始めたら true */
  wakeShadows(g: GameState): boolean {
    if (g.escaping || g.keys < g.reqKeys) return false;
    startEscape(g);
    g.msg = '🔑 影が、目を覚ました\n🚪 漂う灯を追い、扉へ！';
    if (g.stats.evaded > 0) g.msg += '\n🌑 やり過ごした影は、まだ遠い';
    audioService.play('keyEcho', 0.8);
    return true;
  },

  /** 手記を拾う。拾ったらその番号を返す */
  updateNotes(g: GameState): number | undefined {
    const note = g.notes.find(
      n => !n.got &&
        isPlayerNearItem(g.player.x, g.player.y, n.x, n.y, GAME_BALANCE.collision.NOTE_PICKUP_DISTANCE)
    );
    if (!note) return undefined;
    note.got = true;
    g.score += GAME_BALANCE.scoring.NOTE_BONUS;
    audioService.play('note', 0.4);
    return note.id;
  },

  checkExit(g: GameState): keyof typeof CONTENT.stories | null {
    if (!isPlayerNearExit(g.player.x, g.player.y, g.exit.x, g.exit.y)) return null;

    if (g.keys >= g.reqKeys) {
      g.scoreBreakdown = calculateScoreBreakdown({
        exploreScore: g.score,
        remainingTime: g.time,
        lives: g.lives,
        stats: g.stats,
        multiplier: CONFIG.difficulties[g.difficulty].scoreMultiplier,
      });
      g.score = g.scoreBreakdown.total;
      audioService.play('door', 0.5);
      return 'victory';
    }
    if (g.msgTimer <= 0) {
      g.msg = `🔒 鍵が足りない！ (${g.keys}/${g.reqKeys})`;
      g.msgTimer = GAME_BALANCE.timing.LOCKED_MESSAGE_DURATION;
    }
    return null;
  },

  /** Strategy パターンで敵 AI を更新する */
  updateEnemyWithStrategy(
    g: GameState,
    e: Enemy,
    dt: number,
    noise?: NoiseSource
  ): { distance: number; events: readonly GameEvent[] } {
    if (!e.active) {
      // 目の前にいきなり現れないよう、プレイヤーが離れるまで待つ
      const isClear = distance(g.player.x, g.player.y, e.x, e.y) > GAME_BALANCE.enemy.MIN_APPEAR_DISTANCE;
      if (g.gTime >= e.actTime && isClear) e.active = true;
      return { distance: Infinity, events: [] };
    }

    const d = distance(g.player.x, g.player.y, e.x, e.y);

    // 衝突判定。隠れていても、触れられれば見つかる
    if (isPlayerCollidingEnemy(g.player.x, g.player.y, e.x, e.y) && g.invince <= 0) {
      const damageMsg = g.hiding ? '💔 触れられて見つかった！' : '💔 ダメージ！';
      g.lives--;
      g.stats.hits++;
      g.hitCause = findHitCause(g, e);
      g.invince = CONFIG.timing.invinceDuration;
      g.score = Math.max(0, g.score - CONFIG.score.damagePenalty);
      g.combo = 0;

      // 鍵を持っていれば1個ドロップし、捕縛を「事件」にする。
      // 着地は敵と反対方向の歩けるセル（chooseDropCell がデススパイラルを抑制）。
      // 新規 push はしない：ItemMeshes は1アイテム=1点光源で有効ライト数を一定に保つ設計
      // （数が変わると three.js が全被照明マテリアルのシェーダを同期再コンパイルしカクつく）。
      // 取得済みの鍵スロット（got=true・ライトは intensity=0 で常駐）を1つ復活させ、
      // 落下セルへ移す＝配列長＝ライト数は不変のままドロップを表現する。
      const droppedSlot = g.keys > 0 ? g.items.find((it) => it.type === 'key' && it.got) : undefined;
      if (droppedSlot) {
        const cell = chooseDropCell(g.maze, g.player.x, g.player.y, e.x, e.y, g.items);
        // chooseDropCell は安全な隣接が無いとプレイヤー自身のセルへフォールバックする。
        // 隣接候補（pcx±1/pcy±1）が自セルになることはないので、戻り値が自セル＝詰み。
        // 自セルへ落とすと次tickで即再回収され（dropped鍵は加点なし）ペナルティが消えるので落とさない。
        const onPlayerCell =
          cell.x === Math.floor(g.player.x) && cell.y === Math.floor(g.player.y);
        if (onPlayerCell) {
          g.msg = damageMsg;
        } else {
          droppedSlot.x = cell.x;
          droppedSlot.y = cell.y;
          droppedSlot.got = false;
          droppedSlot.dropped = true;
          g.keys--;
          g.msg = '🔑 鍵を落とした！';
        }
      } else {
        g.msg = damageMsg;
      }
      g.msgTimer = GAME_BALANCE.timing.DAMAGE_MESSAGE_DURATION;
      audioService.play('hurt', 0.5);

      // プレイヤーから離れる向きへ押し戻す。壁にめり込むと敵が動けなくなるため、
      // resolveKnockback で歩けるセルの範囲に留める（通常移動と同じ不変条件）。
      const knockback = resolveKnockback(
        g.maze,
        e.x,
        e.y,
        g.player.x,
        g.player.y,
        GAME_BALANCE.collision.ENEMY_KNOCKBACK_DISTANCE
      );
      e.x = knockback.x;
      e.y = knockback.y;
      e.dir += Math.PI;
      // 鍵が鳴っている間は、少し間をおいてまた追ってくる。隠れて音を断つまで終わらない
      const keepsHearing = !!e.keyCall && !e.keyCall.relentless && e.keyCall.noiseLeft > 0;
      if (e.keyCall && keepsHearing) {
        e.keyCall = { ...e.keyCall, phase: 'coming', wait: GAME_BALANCE.keyCall.AFTER_HIT_WAIT, inspect: undefined, hasFound: false };
        e.aiState = 'search';
      } else {
        e.keyCall = undefined;
      }
    }

    if (g.escaping && e.type === 'chaser' && !e.keyCall && e.aiState === 'patrol') rejoinPursuit(g, e);

    // Strategy パターンによるタイプ別 AI 更新
    const strategy = getEnemyStrategy(e.type);
    const result = strategy.update({
      enemy: e,
      playerX: g.player.x,
      playerY: g.player.y,
      isPlayerHiding: g.hiding,
      isPlayerSprinting: g.sprinting,
      maze: g.maze,
      searchMaze: g.searchMaze,
      enemySpeed: capEnemySpeed(g.eSpeed),
      dt,
      gameTime: g.gTime,
      randomFn: Math.random,
      sightRange: g.sightRange,
      searchDuration: g.searchDuration,
      noise,
    });

    // Strategy から発生したイベントを処理
    for (const event of result.events) {
      if (event.type === 'SOUND_PLAY') {
        audioService.play(event.sound, event.volume);
      }
    }

    return { distance: d, events: result.events };
  },

  updateEnemies(
    g: GameState,
    dt: number,
    noise?: NoiseSource
  ): { closest: number; nearest: Enemy | undefined; alerts: EnemyAlert[] } {
    let closest: number = GAME_BALANCE.enemy.INITIAL_CLOSEST_DISTANCE;
    let nearest: Enemy | undefined;
    const alerts: EnemyAlert[] = [];
    for (const e of g.enemies) {
      const r = this.updateEnemyWithStrategy(g, e, dt, noise);
      if (r.distance < closest) {
        closest = r.distance;
        nearest = e;
      }
      if (r.events.some(ev => ev.type === 'ENEMY_VANISHED') && !g.enemies.some(other => other.keyCall)) {
        g.stats.evaded++;
        const bonus = Math.round(GAME_BALANCE.scoring.EVADE_BONUS * OMENS[g.omen].evade);
        g.score += bonus;
        g.msg = `🌑 影は闇に消えた… +${bonus}pt`;
        g.msgTimer = CONFIG.timing.msgDuration;
      }
      if (r.events.some(ev => ev.type === 'ENEMY_FADED') && g.msgTimer <= 0) {
        g.msg = '🌀 歪みは見失い、薄れて消えた';
        g.msgTimer = CONFIG.timing.msgDuration;
      }
      const warping = r.events.find(ev => ev.type === 'ENEMY_WARPING');
      // 鍵や影の案内を消さないよう、ほかの文が出ていないときだけ知らせる
      if (warping && g.msgTimer <= 0) {
        g.msg = warping.byNoise ? '🌀 歪みが、音のした方へ跳ぶ' : '🌀 足音を聞いて、歪みが来る…';
        g.msgTimer = CONFIG.timing.msgDuration;
      }
      if (r.events.some(ev => ev.type === 'ENEMY_INSPECTS')) {
        g.msg = '👁️ 影が、青い光を覗きに来る…';
        g.msgTimer = CONFIG.timing.msgDuration;
      }
      for (const ev of r.events) {
        if (ev.type !== 'ENEMY_ALERT') continue;
        if (ev.alert === 'spotted') g.stats.spotted++;
        alerts.push({ kind: ev.alert, x: ev.x, y: ev.y });
      }
    }
    return { closest, nearest, alerts };
  },

  updateSounds(g: GameState, closestEnemy: number, dt: number, nearest?: Enemy) {
    g.timers.enemySound -= dt;
    g.timers.heartbeat -= dt;

    if (closestEnemy < 10 && g.timers.enemySound <= 0) {
      // 最寄り敵の相対方位を -1(左)〜1(右) のパンに変換して定位させる
      const pan = nearest
        ? Math.sin(normAngle(Math.atan2(nearest.y - g.player.y, nearest.x - g.player.x) - g.player.angle))
        : 0;
      audioService.playSpatial('enemy', Math.max(0.05, 0.45 * (1 - closestEnemy / 10)), pan);
      g.timers.enemySound = 400;
    }
    // 逃走中は、影が離れていても鼓動が止まない
    const pressure = Math.max(1 - closestEnemy / 6, g.escaping ? 0.45 : 0);
    if (pressure > 0 && g.timers.heartbeat <= 0) {
      audioService.play('heartbeat', Math.max(0.08, 0.35 * pressure));
      g.timers.heartbeat = Math.max(280, 750 * (1 - pressure));
    }
  },

  updateFootstep(g: GameState, moved: boolean, dt: number) {
    g.timers.footstep -= dt;
    if (moved && g.timers.footstep <= 0) {
      audioService.play(g.sprinting ? 'sprint' : 'footstep', g.sprinting ? 0.18 : 0.1);
      g.timers.footstep = g.sprinting ? 200 : 300;
    }
  },
});
