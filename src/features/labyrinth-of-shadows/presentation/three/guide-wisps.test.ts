import { planWisps, WISP_COUNT } from './guide-wisps';

/** 東へ伸びて、途中で南へ折れる道 */
const ROUTE = [...Array.from({ length: 12 }, (_, i) => ({ x: i + 0.5, y: 0.5 })), ...Array.from({ length: 12 }, (_, i) => ({ x: 11.5, y: i + 1.5 }))];

describe('扉へ漂う灯', () => {
  test('道の上だけに並び、上限の数を超えない', () => {
    for (let t = 0; t < 3000; t += 100) {
      const wisps = planWisps(ROUTE, t);
      expect(wisps.length).toBeGreaterThan(5);
      expect(wisps.length).toBeLessThanOrEqual(WISP_COUNT);
      wisps.forEach(w => expect(Math.abs(w.y - 0.5) < 1e-6 || Math.abs(w.x - 11.5) < 1e-6).toBe(true));
    }
  });

  test('時間がたつと、扉の方へ進む', () => {
    // 先頭が、扉に最も近い灯
    expect(planWisps(ROUTE, 100)[0].y).toBeGreaterThan(planWisps(ROUTE, 0)[0].y);
  });

  test('扉に着いたら、何も出さない', () => {
    expect(planWisps([{ x: 0.5, y: 0.5 }], 0)).toEqual([]);
  });
});
