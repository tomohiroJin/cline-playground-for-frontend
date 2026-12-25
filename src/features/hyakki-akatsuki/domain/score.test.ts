import { SCORE, scoreSightings } from './score';

describe('score（得点）', () => {
  it('点数は、新しい種 100、見覚え済み 10、連続 10、刻を生き延びる 50、夜明けまで生き延びる 200 である', () => {
    expect(SCORE).toEqual({ newSpecies: 100, knownSpecies: 10, streakUnit: 10, hourSurvived: 50, dawn: 200 });
  });

  describe('scoreSightings', () => {
    it('新しい種を見覚えると 100 点', () => {
      expect(scoreSightings({ sighted: ['kasa'], memorized: [], streak: 1 })).toBe(100);
    });

    it('見覚え済みの種にもう一度だと 10 点', () => {
      expect(scoreSightings({ sighted: ['kasa'], memorized: ['kasa'], streak: 1 })).toBe(10);
    });

    it('同じ手で2体を見覚えると、それぞれの点が入る', () => {
      expect(scoreSightings({ sighted: ['kasa', 'kitsune'], memorized: ['kasa'], streak: 1 })).toBe(110);
    });

    it('2手続けて見覚えると、10 × 連続回数が加わる', () => {
      expect(scoreSightings({ sighted: ['kitsune'], memorized: ['kasa'], streak: 2 })).toBe(100 + 20);
      expect(scoreSightings({ sighted: ['kasa'], memorized: ['kasa', 'kitsune'], streak: 3 })).toBe(10 + 30);
    });

    it('見覚えがなければ 0 点', () => {
      expect(scoreSightings({ sighted: [], memorized: ['kasa'], streak: 0 })).toBe(0);
    });
  });
});
