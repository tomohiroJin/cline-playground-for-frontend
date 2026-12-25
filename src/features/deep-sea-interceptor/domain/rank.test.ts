import { calculateRank } from './rank';

const cleared = { stagesCleared: 5, livesLost: 0, maxCombo: 0, grazeCount: 0 };

describe('calculateRank', () => {
  it('クリアしても、内容によって S・A・B に分かれること', () => {
    expect(calculateRank({ ...cleared, maxCombo: 100 }).rank).toBe('S');
    expect(calculateRank(cleared).rank).toBe('A');
    expect(calculateRank({ ...cleared, livesLost: 6, maxCombo: 100 }).rank).toBe('B');
  });

  it.each([
    [0, 4], [1, 3], [2, 3], [3, 1], [5, 1], [6, 0],
  ])('被弾 %i 回で %i 点になること', (livesLost, points) => {
    expect(calculateRank({ ...cleared, livesLost }).damagePoints).toBe(points);
  });

  it.each([[49, 0], [50, 1], [99, 1], [100, 2]])('最大コンボ %i で %i 点になること', (maxCombo, points) => {
    expect(calculateRank({ ...cleared, maxCombo }).comboPoints).toBe(points);
  });

  it.each([[9, 0], [10, 1], [29, 1], [30, 2]])('グレイズ %i 回で %i 点になること', (grazeCount, points) => {
    expect(calculateRank({ ...cleared, grazeCount }).grazePoints).toBe(points);
  });

  it('クリアできなければ、内容が良くても C 以下になること', () => {
    const best = { livesLost: 0, maxCombo: 200, grazeCount: 100 };
    expect(calculateRank({ ...best, stagesCleared: 4 }).rank).toBe('C');
    expect(calculateRank({ ...best, stagesCleared: 3 }).rank).toBe('C');
    expect(calculateRank({ ...best, stagesCleared: 2 }).rank).toBe('D');
  });
});
