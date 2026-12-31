import { computeChoiceHint } from './choice-hints';
import { createTestFx, createTestPlayer } from '../__tests__/helpers/factories';
import type { Choice } from '../domain/events/event-utils';

const choiceOf = (...conditions: string[]): Choice => ({
  t: '選ぶ', o: [...conditions, 'default'].map(c => ({ c, r: '結果', hp: -3 })),
});
const hint = (choice: Choice, inf: number, stats: { hp?: number; mn?: number } = {}, fx = createTestFx()) =>
  computeChoiceHint(choice, createTestPlayer({ hp: 100, maxHp: 100, mn: 100, maxMn: 100, inf, ...stats }), fx);

describe('computeChoiceHint（情報で段階的に見える手がかり）', () => {
  const choice = choiceOf('mn%>70');

  it('情報20未満では何も見えず、20以上で条件の有無だけが見える', () => {
    expect(hint(choice, 19)).toEqual({ icon: null, text: '', categories: [], mark: null });
    expect(hint(choice, 20)).toMatchObject({ icon: '?', text: '' });
  });

  it('情報35以上で、何が関わるかが曖昧に見える', () => {
    expect(hint(choice, 35)).toMatchObject({ icon: '◈', text: '心の状態が影響するようだ…', mark: null });
  });

  it('情報50以上で、条件の中身と、今の自分で通るかが見える', () => {
    expect(hint(choice, 50, { mn: 71 })).toMatchObject({ text: '精神力に余裕があるなら…', mark: { met: true, label: '今なら通る' } });
    expect(hint(choice, 50, { mn: 70 })).toMatchObject({ mark: { met: false, label: '今は足りない' } });
  });

  it('49までは、通るかどうかの印を見せない', () => {
    expect(hint(choice, 49).mark).toBeNull();
  });

  it('低い時の条件や状態異常の条件は、足りるかではなく、当てはまるかで伝える', () => {
    expect(hint(choiceOf('hp<30'), 50, { hp: 20 }).mark).toEqual({ met: true, label: '今の自分に当てはまる' });
    expect(hint(choiceOf('hp<30'), 50).mark).toEqual({ met: false, label: '今は当てはまらない' });
    expect(hint(choiceOf('status:出血'), 50).mark).toEqual({ met: false, label: '今は当てはまらない' });
  });

  it('継承で条件が緩む時は、緩んだ後の判定を示す', () => {
    const fx = createTestFx({ negotiator: true });
    expect(hint(choice, 50, { mn: 65 }).mark?.met).toBe(false);
    expect(hint(choice, 50, { mn: 65 }, fx).mark?.met).toBe(true);
  });

  it('条件のない選択肢には、印も文も出さない', () => {
    expect(hint(choiceOf(), 50)).toEqual({ icon: null, text: '', categories: ['damage'], mark: null });
  });
});
