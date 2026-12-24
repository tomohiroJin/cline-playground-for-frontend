import { createInitialCaveState } from './initial-cave-state';

describe('createInitialCaveState', () => {
  it('全フィールド定義済み・パーティクルプールは空配列', () => {
    const s = createInitialCaveState();
    expect(s.sparks).toEqual([]);
    expect(s.drips).toEqual([]);
    expect(Object.values(s).every((v) => v !== undefined)).toBe(true);
  });

  it('RNG 非依存: 2 回呼んでも同一の状態を返す', () => {
    // ファクトリが RNG を消費しないことを保証（呼び出しごとに値が変わらない）
    expect(createInitialCaveState()).toEqual(createInitialCaveState());
  });
});
