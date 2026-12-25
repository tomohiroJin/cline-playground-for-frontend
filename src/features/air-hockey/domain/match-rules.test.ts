import { FIELDS, PAIR_MATCH_GOAL_SIZES } from './config';
import { CONSTANTS } from './constants';
import type { ChallengeModifierName } from './daily-challenge';
import { createMatchRules } from './match-rules';

const field = FIELDS[0];
const daily = (...names: ChallengeModifierName[]) =>
  createMatchRules({ field, gameMode: 'free', modifiers: names.map(name => ({ name, description: '' })) });

describe('試合のルール', () => {
  it('特別な条件が無ければ、フィールドも定数もそのまま使う', () => {
    expect(createMatchRules({ field, gameMode: 'free' })).toEqual({ field, constants: CONSTANTS });
  });

  it('ストーリーでは、ステージのアイテム間隔とカムバック補正を使う', () => {
    const { constants } = createMatchRules({ field, gameMode: 'story', stageId: '1-2' });
    expect(constants.TIMING.ITEM_SPAWN).toBe(4000);
    expect(constants.COMEBACK).toEqual({ THRESHOLD: 2, MALLET_BONUS: 0.15, GOAL_REDUCTION: 0.1 });
  });

  it('ストーリー以外では、前に選んだステージの調整を使わない', () => {
    expect(createMatchRules({ field, gameMode: 'free', stageId: '1-2' }).constants).toEqual(CONSTANTS);
  });

  it('ペアマッチでは、ゴールを広げる', () => {
    expect(createMatchRules({ field, gameMode: '2v2-local' }).field.goalSize).toBe(PAIR_MATCH_GOAL_SIZES[field.id]);
    expect(field.goalSize).toBe(160);
  });

  describe('デイリーチャレンジの特殊ルール', () => {
    it('パックが高速', () => {
      expect(daily('fastPuck').constants.RULES.PUCK_SPEED).toBeGreaterThan(1);
    });

    it('ゴールが狭い', () => {
      const rules = daily('smallGoal');
      expect(rules.field.goalSize).toBeLessThan(field.goalSize);
      // パックが通れる幅は残す
      expect(rules.field.goalSize).toBeGreaterThan(CONSTANTS.SIZES.PUCK * 2);
    });

    it('アイテム大量出現', () => {
      const { constants } = daily('manyItems');
      expect(constants.TIMING.ITEM_SPAWN).toBeLessThan(CONSTANTS.TIMING.ITEM_SPAWN);
      expect(constants.RULES.MAX_ITEMS).toBeGreaterThan(CONSTANTS.RULES.MAX_ITEMS);
    });

    it('マレットが巨大', () => {
      expect(daily('bigMallet').constants.RULES.MALLET_SCALE).toBeGreaterThan(1);
    });

    it('アイテムなし', () => {
      expect(daily('noItems').constants.RULES.MAX_ITEMS).toBe(0);
    });

    it('2つのルールを重ねられる', () => {
      const { constants } = daily('fastPuck', 'manyItems');
      expect(constants.RULES.PUCK_SPEED).toBeGreaterThan(1);
      expect(constants.RULES.MAX_ITEMS).toBeGreaterThan(CONSTANTS.RULES.MAX_ITEMS);
    });
  });
});
