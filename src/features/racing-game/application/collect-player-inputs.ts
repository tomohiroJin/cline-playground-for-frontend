// 自由対戦（RacingGame.tsx）の入力収集
//
// キャンペーンは input-processor.ts の processInput を使う。CPU のドリフト中の
// 舵の決め方が両者で違うため、1つにまとめると自由対戦の CPU の走りが変わる。

import type { Player } from '../domain/player/types';
import type { Point } from '../domain/shared/types';
import type { CpuDifficulty } from '../domain/player/cpu-strategy';
import { createCpuStrategy } from '../domain/player/cpu-strategy';
import { PLAYER, DRIFT } from '../domain/player/constants';
import { GAME } from '../domain/race/constants';
import { getTrackInfo } from '../domain/track/track';
import { normalizeAngle } from '../domain/shared/math-utils';
import { getCardMultiplier } from '../domain/card/card-effect';
import type { TouchState } from './ports/input-port';

/** デモ走行の CPU の腕前 */
const DEMO_CPU_SKILL = 0.7;

/** 腕前の数値を難易度に変換 */
const toDifficulty = (skill: number): CpuDifficulty =>
  skill >= 0.8 ? 'hard' : skill >= 0.4 ? 'normal' : 'easy';

/** プレイヤー入力の型 */
export interface PlayerInput {
  readonly rot: number;
  readonly turnRate: number;
  readonly handbrake: boolean;
}

/** 全プレイヤーの1フレーム分の入力を集める */
export const collectPlayerInputs = (
  players: readonly Player[],
  keys: Record<string, boolean>,
  touch: TouchState,
  mode: string,
  demo: boolean,
  cpuSkill: number,
  pts: readonly Point[],
): PlayerInput[] =>
  players.map((p, i) => {
    let rot = 0;
    let handbrake = false;
    if (demo || p.isCpu) {
      const strategy = createCpuStrategy(Math.random, toDifficulty(demo ? DEMO_CPU_SKILL : cpuSkill));
      rot = strategy.calculateTurn(p, pts, GAME.TRACK_WIDTH);
      if (!demo && strategy.shouldDrift(p, pts, GAME.TRACK_WIDTH)) {
        handbrake = true;
        if (rot === 0) {
          const info = getTrackInfo(p.x, p.y, pts, GAME.TRACK_WIDTH);
          const toCenter = Math.atan2(info.pt.y - p.y, info.pt.x - p.x);
          const diff = normalizeAngle(toCenter - p.angle);
          rot = diff >= 0 ? PLAYER.TURN_RATE : -PLAYER.TURN_RATE;
        }
      }
    } else if (i === 0) {
      // 2人対戦では ← / → は P2 のキー
      const arrows = mode !== '2p';
      if (keys.a || keys.A || touch.L || (arrows && keys.ArrowLeft)) rot = -PLAYER.TURN_RATE;
      if (keys.d || keys.D || touch.R || (arrows && keys.ArrowRight)) rot = PLAYER.TURN_RATE;
      handbrake = touch.D || (mode === '2p' ? !!keys['code:ShiftLeft'] : !!keys[' ']);
    } else {
      if (keys.ArrowLeft) rot = -PLAYER.TURN_RATE;
      if (keys.ArrowRight) rot = PLAYER.TURN_RATE;
      handbrake = !!keys['code:ShiftRight'] || !!keys.Enter;
    }
    const turnMul = getCardMultiplier(p.activeCards, 'turnMultiplier');
    const turnRate = p.drift.active && rot !== 0
      ? Math.sign(rot) * (PLAYER.TURN_RATE * DRIFT.ANGLE_MULTIPLIER * turnMul)
      : rot * turnMul;
    return { rot, turnRate, handbrake };
  });
