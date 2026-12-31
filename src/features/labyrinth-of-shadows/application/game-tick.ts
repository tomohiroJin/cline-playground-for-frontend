import type { GameState, EnemyAlert } from '../domain/types';
import { createGameLogic } from './game-logic';
import type { AudioPort } from './ports/audio-port';
import { tryThrowStone, updateStoneProjectiles } from '../domain/services/stone';
import { tryUseTool, updatePlaced } from '../domain/services/tools';
import { CONTENT } from '../domain/content';
import { GAME_BALANCE } from '../domain/constants';

const say = (g: GameState, msg: string): void => {
  g.msg = msg;
  g.msgTimer = GAME_BALANCE.timing.MESSAGE_DURATION;
};

/** 逃走中の、BGM の張りつめ方の下限 */
const ESCAPE_TENSION = 0.75;

/** プレイヤー入力（1フレーム分） */
export interface TickInput {
  readonly left: boolean;
  readonly right: boolean;
  readonly forward: boolean;
  readonly backward: boolean;
  readonly hide: boolean;
  readonly sprint: boolean;
  readonly throwStone: boolean;
  /** 横移動（省略時は false。left/right はマウス・矢印キーによる旋回専用） */
  readonly strafeLeft?: boolean;
  readonly strafeRight?: boolean;
  /** 手に持った道具を使う入力（Eキー/タッチボタン。省略時は false） */
  readonly useTool?: boolean;
}

/** ティックの結果状態 */
export type TickStatus = 'playing' | 'timeout' | 'victory' | 'gameover';

/** ティック結果 */
export interface TickResult {
  readonly status: TickStatus;
  readonly closestEnemy: number;
  readonly moved: boolean;
  readonly alerts: readonly EnemyAlert[];
  /** このフレームで拾った手記の番号 */
  readonly noteFound?: number;
}

/**
 * 1フレーム分のゲームロジックを進める純粋関数。
 * 描画・React に依存せず、旧描画ループ実装から抽出したロジック部と同一挙動を保つ（パリティ）。
 * マウスルックによる角度変更は呼び出し側で g.player.angle に適用済みである前提。
 * 音の口を受け取り、フレームごとに呼ぶ関数を返す。
 */
export const createAdvanceGame = (audioService: AudioPort) => {
  const gameLogic = createGameLogic(audioService);

  return (g: GameState, dt: number, input: TickInput): TickResult => {
    g.gTime += dt;
    g.time -= dt;
    if (g.invince > 0) g.invince -= dt;
    if (g.msgTimer > 0) g.msgTimer -= dt;
    if (g.speedBoost > 0) g.speedBoost -= dt;
    if (g.enemyRevealTimer > 0) g.enemyRevealTimer -= dt;

    if (g.time <= 0) {
      return { status: 'timeout', closestEnemy: Infinity, moved: false, alerts: [] };
    }

    gameLogic.updateHiding(g, input.hide, dt);
    gameLogic.updateSprinting(g, input.sprint, dt);
    const moved = gameLogic.updatePlayer(
      g,
      {
        left: input.left,
        right: input.right,
        forward: input.forward,
        backward: input.backward,
        strafeLeft: input.strafeLeft,
        strafeRight: input.strafeRight,
      },
      dt
    );
    gameLogic.updateFootstep(g, moved, dt);
    const trapNoise = gameLogic.updateItems(g);
    const noteFound = gameLogic.updateNotes(g);

    // 石: 投擲入力 → 飛行更新 → 着地音（音源はこのフレームの敵更新に渡す）
    if (input.throwStone && tryThrowStone(g)) {
      audioService.play('stoneThrow', 0.3);
    }
    const stoneNoise = updateStoneProjectiles(g, dt);
    if (stoneNoise) audioService.play('stoneLand', 0.35);

    const used = input.useTool ? tryUseTool(g) : undefined;
    if (used) {
      say(g, `${CONTENT.items[used].emoji} ${CONTENT.toolUsed[used]}`);
      audioService.play(used === 'speed' ? 'speed' : 'place', 0.4);
    }
    const placed = updatePlaced(g, dt);
    if (placed.noise) audioService.play('bell', 0.4);
    if (placed.sealed) {
      say(g, `🧿 札が、影を闇へ封じた！`);
      audioService.play('seal', 0.7);
    }
    if (placed.candleOut) say(g, '🕯️ 蝋燭が、燃え尽きた');
    // 同じフレームに重なったら、音の大きい順に選ぶ
    const noise = trapNoise ?? placed.noise ?? stoneNoise;

    const exitResult = gameLogic.checkExit(g);
    if (exitResult === 'victory') {
      return { status: 'victory', closestEnemy: Infinity, moved, alerts: [], noteFound };
    }

    const enemyResult = gameLogic.updateEnemies(g, dt, noise);
    if (g.lives <= 0) {
      return { status: 'gameover', closestEnemy: enemyResult.closest, moved, alerts: enemyResult.alerts, noteFound };
    }

    gameLogic.updateSounds(g, enemyResult.closest, dt, enemyResult.nearest);
    audioService.updateBGM(Math.max(g.escaping ? ESCAPE_TENSION : 0, 1 - enemyResult.closest / 8));

    return { status: 'playing', closestEnemy: enemyResult.closest, moved, alerts: enemyResult.alerts, noteFound };
  };
};
