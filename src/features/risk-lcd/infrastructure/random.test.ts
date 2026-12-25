import { rand } from './random';

describe('rand.int', () => {
  it('0以上n未満のランダム整数を返す', () => {
    for (let i = 0; i < 100; i++) {
      const v = rand.int(10);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(10);
      expect(Number.isInteger(v)).toBe(true);
    }
  });
});

describe('rand.pick', () => {
  it('配列からランダムに1要素を返す', () => {
    const arr = [1, 2, 3, 4, 5];
    for (let i = 0; i < 50; i++) {
      expect(arr).toContain(rand.pick(arr));
    }
  });

  it('空配列でエラーを投げる', () => {
    expect(() => rand.pick([])).toThrow('Rand.pick: empty');
  });
});

describe('rand.chance', () => {
  it('確率0では常にfalse', () => {
    for (let i = 0; i < 50; i++) {
      expect(rand.chance(0)).toBe(false);
    }
  });

  it('確率1では常にtrue', () => {
    for (let i = 0; i < 50; i++) {
      expect(rand.chance(1)).toBe(true);
    }
  });

  it('確率0.5で概ね50%の分布になる', () => {
    const trials = 1000;
    let trueCount = 0;
    for (let i = 0; i < trials; i++) {
      if (rand.chance(0.5)) trueCount++;
    }
    // 許容誤差: 期待値の ±40%
    const expected = trials * 0.5;
    expect(trueCount).toBeGreaterThan(expected * 0.6);
    expect(trueCount).toBeLessThan(expected * 1.4);
  });
});

describe('rand.int 分布テスト', () => {
  it('各値が概ね均等に出現する', () => {
    const n = 5;
    const trials = 1000;
    const counts = new Array(n).fill(0);
    for (let i = 0; i < trials; i++) {
      counts[rand.int(n)]++;
    }
    // 各値が期待値の半分以上出現すること
    const expected = trials / n;
    for (let i = 0; i < n; i++) {
      expect(counts[i]).toBeGreaterThan(expected * 0.4);
      expect(counts[i]).toBeLessThan(expected * 1.6);
    }
  });
});

describe('rand.shuffle', () => {
  it('同じ要素を含む配列を返す', () => {
    const arr = [1, 2, 3, 4, 5];
    const shuffled = rand.shuffle(arr);
    expect(shuffled).toHaveLength(arr.length);
    expect(shuffled.sort()).toEqual(arr.sort());
  });

  it('元の配列を変更しない', () => {
    const arr = [1, 2, 3, 4, 5];
    const copy = [...arr];
    rand.shuffle(arr);
    expect(arr).toEqual(copy);
  });

  it('空配列は空配列を返す', () => {
    expect(rand.shuffle([])).toEqual([]);
  });
});
