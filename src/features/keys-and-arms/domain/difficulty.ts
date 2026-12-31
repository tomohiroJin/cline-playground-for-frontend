/**
 * Keys & Arms - 難易度パラメータ
 *
 * engine.ts から抽出した純粋関数群。
 * ゲームバランスに関する全パラメータを管理する。
 */

import { clamp } from './math';

/** DbC アサーション（テスト時にはエラーを投げる） */
const assert = (cond: boolean, msg = 'Assertion failed'): void => { if (!cond) throw new Error(msg); };

export const difficulty = {
  /** Beat length in ticks for a given loop (lower = faster) */
  beatLength(loop: number): number {
    assert(loop >= 1, 'loop must be >= 1');
    if (loop <= 3) return Math.max(20, 34 - (loop - 1) * 7);
    return Math.max(14, 20 - (loop - 3) * 2);
  },

  /** Hazard cycle period for cave traps/enemies. Floor = base - 3 */
  hazardCycle(loop: number, base: number): number {
    assert(base >= 3, 'base period must be >= 3');
    return Math.max(base - 3, base - loop);
  },

  /** Boss arm speed (beats per move) for a given loop */
  bossArmSpeed(loop: number): number { return loop <= 1 ? 3 : 2; },

  /** Boss arm rest time for a given loop */
  bossArmRest(loop: number): number {
    return [5, 4, 3, 2][clamp(loop - 1, 0, 3)];
  },

  /** 置いた宝石がこの個数になったとき、城の腕が1本、置いてある宝石へ伸びる */
  bossLungeAt(loop: number): readonly number[] { return loop <= 1 ? [4] : [2, 4, 5]; },

  /** Stage 2 enemy goal count */
  grassGoal(loop: number): number { return 10 + loop * 4; },

  /** 草原の敵の割合。残りは普通の敵。鎧の敵は4周目から出て、9周目まで増える */
  grassEnemyMix(loop: number): { shifter: number; dasher: number; armored: number } {
    if (loop === 1) return { shifter: .15, dasher: 0, armored: 0 };
    if (loop === 2) return { shifter: .25, dasher: .3, armored: 0 };
    const armored = loop < 4 ? 0 : Math.min(.25, .1 + (loop - 4) * .03);
    return { shifter: .3, dasher: .45, armored };
  },

  /** 草原で空振りしたあと、次の攻撃まで待つ長さ（ティック）。半拍。1周目は覚える時間として、その半分 */
  grassWhiffStagger(loop: number): number {
    return Math.round(difficulty.beatLength(loop) / (loop === 1 ? 4 : 2));
  },

  /** Cage max progress for a given loop */
  cageMax(loop: number): number { return 50 + loop * 15; },

  /** Is this loop the true ending? (3周ごと: 3, 6, 9...) */
  isTrueEnding(loop: number): boolean { return loop >= 3 && loop % 3 === 0; },

  /** Shield count for boss stage: base 1 + earned from Stage 2 */
  bossShields(earned: number): number { return Math.min(5, 1 + earned); }
};
