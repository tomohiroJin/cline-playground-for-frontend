import { recordMatchResult, getSuggestedDifficulty, StreakRecord, STREAK_THRESHOLD } from './difficulty-adjust';

describe('recordMatchResult', () => {
  it('勝利で連勝カウントが増加する', () => {
    const prev: StreakRecord = { winStreak: 0, loseStreak: 0 };
    const next = recordMatchResult(prev, true);
    expect(next.winStreak).toBe(1);
    expect(next.loseStreak).toBe(0);
  });

  it('敗北で連敗カウントが増加する', () => {
    const prev: StreakRecord = { winStreak: 0, loseStreak: 0 };
    const next = recordMatchResult(prev, false);
    expect(next.loseStreak).toBe(1);
    expect(next.winStreak).toBe(0);
  });

  it('勝利で連敗カウントがリセットされる', () => {
    const prev: StreakRecord = { winStreak: 0, loseStreak: 2 };
    const next = recordMatchResult(prev, true);
    expect(next.winStreak).toBe(1);
    expect(next.loseStreak).toBe(0);
  });

  it('敗北で連勝カウントがリセットされる', () => {
    const prev: StreakRecord = { winStreak: 2, loseStreak: 0 };
    const next = recordMatchResult(prev, false);
    expect(next.loseStreak).toBe(1);
    expect(next.winStreak).toBe(0);
  });

  it('連続して勝利するとカウントが累積する', () => {
    let record: StreakRecord = { winStreak: 0, loseStreak: 0 };
    record = recordMatchResult(record, true);
    record = recordMatchResult(record, true);
    record = recordMatchResult(record, true);
    expect(record.winStreak).toBe(3);
  });
});

describe('getSuggestedDifficulty', () => {
  it('3連敗で難易度を下げる提案を返す', () => {
    const record: StreakRecord = { winStreak: 0, loseStreak: STREAK_THRESHOLD };
    const suggestion = getSuggestedDifficulty(record, 'normal');
    expect(suggestion).toBe('easy');
  });

  it('3連勝で難易度を上げる提案を返す', () => {
    const record: StreakRecord = { winStreak: STREAK_THRESHOLD, loseStreak: 0 };
    const suggestion = getSuggestedDifficulty(record, 'normal');
    expect(suggestion).toBe('hard');
  });

  it('easy で連敗しても下がらない（最低難易度）', () => {
    const record: StreakRecord = { winStreak: 0, loseStreak: STREAK_THRESHOLD };
    const suggestion = getSuggestedDifficulty(record, 'easy');
    expect(suggestion).toBeUndefined();
  });

  it('hard で連勝しても上がらない（最高難易度）', () => {
    const record: StreakRecord = { winStreak: STREAK_THRESHOLD, loseStreak: 0 };
    const suggestion = getSuggestedDifficulty(record, 'hard');
    expect(suggestion).toBeUndefined();
  });

  it('連勝・連敗が閾値未満なら提案なし', () => {
    const record: StreakRecord = { winStreak: 2, loseStreak: 0 };
    const suggestion = getSuggestedDifficulty(record, 'normal');
    expect(suggestion).toBeUndefined();
  });
});
