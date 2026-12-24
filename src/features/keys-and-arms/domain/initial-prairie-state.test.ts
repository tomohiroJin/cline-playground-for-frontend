import { createInitialPrairieState } from './initial-prairie-state';

describe('createInitialPrairieState', () => {
  it('全フィールド定義済み・プールは空配列', () => {
    const s = createInitialPrairieState();
    expect(s.slash).toEqual([]);
    expect(s.miss).toEqual([]);
    expect(Object.values(s).every((v) => v !== undefined)).toBe(true);
  });

  it('不活性デフォルト（goal / guards は 0）', () => {
    const s = createInitialPrairieState();
    expect(s.goal).toBe(0);
    expect(s.guards).toBe(0);
  });

  it('RNG 非依存: 2 回呼んでも同一の状態を返す', () => {
    // ファクトリが RNG を消費しないことを保証（呼び出しごとに値が変わらない）
    expect(createInitialPrairieState()).toEqual(createInitialPrairieState());
  });
});
