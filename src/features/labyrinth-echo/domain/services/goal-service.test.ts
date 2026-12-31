import { nextGoal, trophyGoal } from './goal-service';
import { ENDINGS } from '../constants/ending-defs';
import { DIFFICULTY } from '../constants/difficulty-defs';
import { UNLOCKS } from '../constants/unlock-defs';
import { createTestMeta } from '../../__tests__/helpers/factories';

describe('nextGoal（次に試すこと）', () => {
  it.each(DIFFICULTY.map(d => d.id))('まだ生還したことがなければ、%s で失敗した後も、生還への具体的な一歩を示す', id => {
    expect(nextGoal(createTestMeta(), id)).toMatch(id === 'easy' ? /第5層の扉/ : /探索者で生還する/);
  });

  it('どの結末を見た後でも、まだ見ていない結末の条件を1つ示す', () => {
    for (const seen of ENDINGS) {
      const goal = nextGoal(createTestMeta({ endings: [seen.id] }), 'normal');
      expect(ENDINGS.filter(e => e.id !== seen.id).map(e => e.goal)).toContain(goal);
    }
  });

  it('示した目標を順に達成していくと、すべての結末を1度ずつ通り、最後は何も示さない', () => {
    const seen: string[] = ['standard'];
    for (let goal = nextGoal(createTestMeta({ endings: seen }), 'normal'); goal; goal = nextGoal(createTestMeta({ endings: seen }), 'normal')) {
      seen.push(ENDINGS.find(e => e.goal === goal)!.id);
    }
    expect([...seen].sort()).toEqual(ENDINGS.map(e => e.id).sort());
  });

  it('結末の題名は明かさない', () => {
    for (const e of ENDINGS) expect(e.goal).not.toContain(e.name);
  });
});

describe('trophyGoal（難易度クリア報酬の条件）', () => {
  const goals = UNLOCKS.filter(u => u.category === 'trophy').map(trophyGoal);

  it('難易度の名前か、結末の条件で書き、内部の名前を出さない', () => {
    expect(goals[0]).toBe('探索者難度をクリアして解放');
    expect(goals).toHaveLength(5);
    for (const goal of goals) expect(goal).not.toMatch(/[a-z_]/);
  });
});
