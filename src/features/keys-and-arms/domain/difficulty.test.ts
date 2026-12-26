/**
 * Keys & Arms - 難易度設定のテスト
 */
import { difficulty } from './difficulty';

describe('Keys & Arms - 難易度設定', () => {
  // ── beatLength ───────────────────────────────────────

  describe('beatLength - ビート長', () => {
    it('ループ1で34フレーム', () => {
      expect(difficulty.beatLength(1)).toBe(34);
    });

    it('ループ2で27フレーム', () => {
      expect(difficulty.beatLength(2)).toBe(27);
    });

    it('ループ3で20フレーム', () => {
      expect(difficulty.beatLength(3)).toBe(20);
    });

    it('ループ4以降は徐々に減少する', () => {
      // loop=4: max(14, 20-(4-3)*2) = max(14,18) = 18
      expect(difficulty.beatLength(4)).toBe(18);
      // loop=5: max(14, 20-(5-3)*2) = max(14,16) = 16
      expect(difficulty.beatLength(5)).toBe(16);
    });

    it('最低14フレームを下回らない', () => {
      expect(difficulty.beatLength(10)).toBe(14);
      expect(difficulty.beatLength(20)).toBe(14);
    });
  });

  // ── hazardCycle ──────────────────────────────────────

  describe('hazardCycle - ハザードサイクル', () => {
    it('ループ1、base6で5を返す', () => {
      // max(6-3, 6-1) = max(3,5) = 5
      expect(difficulty.hazardCycle(1, 6)).toBe(5);
    });

    it('ループが高いとサイクルが短くなる', () => {
      expect(difficulty.hazardCycle(3, 6)).toBe(3);
    });

    it('下限 base-3 を下回らない', () => {
      // max(6-3, 6-10) = max(3,-4) = 3
      expect(difficulty.hazardCycle(10, 6)).toBe(3);
    });
  });

  // ── bossArmSpeed / bossArmRest ───────────────────────

  describe('bossArmSpeed - ボスアームの速度', () => {
    it('ループ1では3を返す', () => {
      expect(difficulty.bossArmSpeed(1)).toBe(3);
    });

    it('ループ2以降では2を返す', () => {
      expect(difficulty.bossArmSpeed(2)).toBe(2);
      expect(difficulty.bossArmSpeed(5)).toBe(2);
    });
  });

  describe('bossArmRest - ボスアームの休憩時間', () => {
    it('ループ別に正しい値を返す', () => {
      expect(difficulty.bossArmRest(1)).toBe(5);
      expect(difficulty.bossArmRest(2)).toBe(4);
      expect(difficulty.bossArmRest(3)).toBe(3);
      expect(difficulty.bossArmRest(4)).toBe(2);
    });

    it('ループ5以上でも2を下回らない', () => {
      expect(difficulty.bossArmRest(5)).toBe(2);
      expect(difficulty.bossArmRest(10)).toBe(2);
    });
  });

  // ── grassGoal / grassEnemyMix ────────────────────────

  describe('grassGoal - ステージ2の目標キル数', () => {
    it('ループ1で14', () => {
      expect(difficulty.grassGoal(1)).toBe(14);
    });

    it('ループ数に比例して増加する', () => {
      expect(difficulty.grassGoal(2)).toBe(18);
      expect(difficulty.grassGoal(3)).toBe(22);
    });
  });

  describe('grassEnemyMix - ステージ2の敵構成', () => {
    it('ループ1ではシフターのみ（ダッシャーなし）', () => {
      const mix = difficulty.grassEnemyMix(1);
      expect(mix.shifter).toBe(0.15);
      expect(mix.dasher).toBe(0);
    });

    it('ループ2でダッシャーが登場する', () => {
      const mix = difficulty.grassEnemyMix(2);
      expect(mix.shifter).toBe(0.25);
      expect(mix.dasher).toBe(0.3);
    });

    it('ループ3以降で最大確率になる', () => {
      const mix = difficulty.grassEnemyMix(3);
      expect(mix.shifter).toBe(0.3);
      expect(mix.dasher).toBe(0.45);
    });

    it('シフターとダッシャーの割合は、ループ5以降もループ3と同じ', () => {
      expect(difficulty.grassEnemyMix(5)).toMatchObject({ shifter: 0.3, dasher: 0.45 });
    });

    it('鎧の敵は、ループ3までは出ない', () => {
      for (const loop of [1, 2, 3]) expect(difficulty.grassEnemyMix(loop).armored).toBe(0);
    });

    it('鎧の敵は、ループ4から出て、ループ9まで増え続ける', () => {
      expect(difficulty.grassEnemyMix(4).armored).toBeCloseTo(0.1);
      for (let loop = 4; loop < 9; loop++) {
        expect(difficulty.grassEnemyMix(loop + 1).armored).toBeGreaterThan(difficulty.grassEnemyMix(loop).armored);
      }
      expect(difficulty.grassEnemyMix(9).armored).toBe(0.25);
    });

    it('どのループでも、割合の合計は1を超えない', () => {
      for (let loop = 1; loop <= 30; loop++) {
        const { shifter, dasher, armored } = difficulty.grassEnemyMix(loop);
        expect(shifter + dasher + armored).toBeLessThanOrEqual(1);
      }
    });
  });

  // ── cageMax ──────────────────────────────────────────

  describe('cageMax - ケージ進捗上限', () => {
    it('ループ1で65', () => {
      expect(difficulty.cageMax(1)).toBe(65);
    });

    it('ループ数に比例して増加する', () => {
      expect(difficulty.cageMax(2)).toBe(80);
      expect(difficulty.cageMax(3)).toBe(95);
    });
  });

  // ── isTrueEnding ─────────────────────────────────────

  describe('isTrueEnding - 真エンディング判定', () => {
    it('ループ1-2ではfalse', () => {
      expect(difficulty.isTrueEnding(1)).toBe(false);
      expect(difficulty.isTrueEnding(2)).toBe(false);
    });

    it('3の倍数ループ（3, 6, 9）でtrue', () => {
      expect(difficulty.isTrueEnding(3)).toBe(true);
      expect(difficulty.isTrueEnding(6)).toBe(true);
      expect(difficulty.isTrueEnding(9)).toBe(true);
    });

    it('3の倍数でないループ（4, 5, 7, 8）ではfalse', () => {
      expect(difficulty.isTrueEnding(4)).toBe(false);
      expect(difficulty.isTrueEnding(5)).toBe(false);
      expect(difficulty.isTrueEnding(7)).toBe(false);
      expect(difficulty.isTrueEnding(8)).toBe(false);
    });
  });

  // ── bossShields ──────────────────────────────────────

  describe('bossShields - ボスシールド数', () => {
    it('獲得0で1（ベース）', () => {
      expect(difficulty.bossShields(0)).toBe(1);
    });

    it('獲得数に応じて増加する', () => {
      expect(difficulty.bossShields(1)).toBe(2);
      expect(difficulty.bossShields(3)).toBe(4);
    });

    it('上限5を超えない', () => {
      expect(difficulty.bossShields(4)).toBe(5);
      expect(difficulty.bossShields(10)).toBe(5);
    });
  });
});
