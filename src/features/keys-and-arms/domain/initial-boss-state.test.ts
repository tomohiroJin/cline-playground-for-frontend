import { createInitialBossState } from './initial-boss-state';

describe('createInitialBossState', () => {
  it('全フィールド定義済み・プールは空配列', () => {
    const s = createInitialBossState();
    expect(s.particles).toEqual([]);
    expect(s.armTrail).toEqual([]);
    expect(Object.values(s).every((v) => v !== undefined)).toBe(true);
  });

  it('アーム配列は不活性（空）・シールドは 0', () => {
    const s = createInitialBossState();
    // 型では満たせない「不活性」不変条件を検証（loop 依存値が混入していないこと）
    expect(s.armStage).toEqual([]);
    expect(s.armSpeed).toEqual([]);
    expect(s.shields).toBe(0);
  });

  it('RNG 非依存: 2 回呼んでも同一の状態を返す', () => {
    // ファクトリが RNG を消費しないことを保証（呼び出しごとに値が変わらない）
    expect(createInitialBossState()).toEqual(createInitialBossState());
  });
});
