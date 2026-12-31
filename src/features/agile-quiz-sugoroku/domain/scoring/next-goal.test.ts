/**
 * 次の目標のテスト
 */
import { createClassifyStats } from '../testing/test-factories';
import { getNextGoal, type NextGoalInput } from './next-goal';

const goalOf = (overrides: Partial<NextGoalInput>) => getNextGoal({
  score: 52, team: createClassifyStats(), sprintCount: 3,
  totalCorrect: 11, totalQuestions: 21, difficulty: 'normal', ...overrides,
});

describe('getNextGoal', () => {
  it('1つ上の評価までの点数と、届くまでの正解数の目安を出す', () => {
    // 21問では1問が約2.4点なので、8点には4問
    expect(goalOf({ score: 52 })).toBe('あと8点で B 評価（正解をおよそ4問ふやすと届く）');
  });

  it('点数の端数は切り上げる', () => {
    expect(goalOf({ score: 44.6 })).toContain('あと1点で C 評価');
  });

  it('Hard では、ボーナスの分だけ少ない正解数で届く', () => {
    // 1問が約2.6点なので、10点には Normal の5問より少ない4問
    expect(goalOf({ score: 50 })).toContain('およそ5問');
    expect(goalOf({ score: 50, difficulty: 'hard' })).toContain('およそ4問');
  });

  it('残りの問題をすべて正解しても届かないなら、正解数の目安は出さない', () => {
    expect(goalOf({ score: 60, totalCorrect: 20 })).toBe('あと15点で A 評価');
  });

  it('負債だけが足りないなら、減らす量を目標にする', () => {
    // 3スプリントでは負債20ptで安定性70。負債20以下・安定性65以上が条件
    const team = createClassifyStats({ tp: 75, debt: 26, stab: 61, spd: 7 });
    expect(goalOf({ score: 70, team })).toBe('負債をあと6pt 減らせば「シナジーチーム」');
  });

  it('スプリントが1つなら、安定性の条件に届くまで減らす', () => {
    // 負債7ptで安定性68.5、8ptで64
    const team = createClassifyStats({ tp: 71, debt: 10, stab: 55 });
    expect(goalOf({ score: 65, team, sprintCount: 1 })).toContain('あと3pt');
  });

  it('S 評価なら、1つ上の難易度をすすめる', () => {
    const team = createClassifyStats({ tp: 100, debt: 0, stab: 100 });
    expect(goalOf({ score: 95, team })).toBe('次は Hard で S 評価をめざそう');
    expect(goalOf({ score: 110, team, difficulty: 'extreme' })).toContain('全問正解');
  });
});
