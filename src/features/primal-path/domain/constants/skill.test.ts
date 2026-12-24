/**
 * skill のテスト
 */
import { A_SKILLS } from './skill';

describe('A_SKILLS（アクティブスキル）', () => {
  it('4種類のスキルが定義されている', () => {
    expect(A_SKILLS).toHaveLength(4);
  });

  it('各スキルに必要なプロパティが揃っている', () => {
    A_SKILLS.forEach(s => {
      expect(s).toHaveProperty('id');
      expect(s).toHaveProperty('nm');
      expect(s).toHaveProperty('fx');
      expect(s).toHaveProperty('cd');
    });
  });
});
