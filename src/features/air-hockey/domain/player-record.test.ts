import { FIELDS, ITEMS } from './config';
import {
  createPlayerRecord,
  describeAchievementProgress,
  getFieldsWon,
  getTotalWinLoss,
  recordOutcome,
  type MatchOutcome,
} from './player-record';

const outcome = (overrides: Partial<MatchOutcome> = {}): MatchOutcome => ({
  isWin: true, fieldId: 'classic', opponentId: 'rookie', winScore: 3, durationMs: 60000, itemTypes: [], isDaily: false,
  ...overrides,
});
const play = (...outcomes: Partial<MatchOutcome>[]) =>
  outcomes.reduce((record, o) => recordOutcome(record, outcome(o)), createPlayerRecord());

describe('一人用の戦績', () => {
  it('勝つと連勝が伸び、負けると0に戻る。最高の連勝は残る', () => {
    const record = play({}, {}, { isWin: false }, {});
    expect(record).toMatchObject({ winStreak: 1, bestStreak: 2 });
  });

  it('フィールド別・相手別に勝敗を数え、通算も出す', () => {
    const record = play({}, { isWin: false }, { fieldId: 'wide', opponentId: 'ace', isWin: false });
    expect(record.fields).toEqual({ classic: { wins: 1, losses: 1 }, wide: { wins: 0, losses: 1 } });
    expect(record.opponents).toEqual({ rookie: { wins: 1, losses: 1 }, ace: { wins: 0, losses: 1 } });
    expect(getFieldsWon(record)).toEqual(['classic']);
    expect(getTotalWinLoss(record)).toEqual({ wins: 1, losses: 2 });
  });

  it('最短の勝利は、勝利スコアごとに短い方を残す', () => {
    const record = play({ durationMs: 50000 }, { durationMs: 70000 }, { winScore: 7, durationMs: 200000 });
    expect(record.fastestWins).toEqual({ 3: 50000, 7: 200000 });
  });

  it.each([['負けた試合', { isWin: false }], ['デイリー', { isDaily: true }], ['時間の無い試合', { durationMs: 0 }]])(
    '%sは、最短の勝利に数えない', (_label, o) => {
      expect(play(o).fastestWins).toEqual({});
    }
  );

  it('アイテムの種類は、勝敗によらず試合をまたいで集まる', () => {
    const record = play({ itemTypes: ['split', 'speed'], isWin: false }, { itemTypes: ['speed', 'big'] });
    expect(record.itemTypes).toEqual(['split', 'speed', 'big']);
  });

  it('元の戦績は書き換えない', () => {
    const before = createPlayerRecord();
    recordOutcome(before, outcome({ itemTypes: ['split'] }));
    expect(before).toEqual(createPlayerRecord());
  });

  it('積み重ねる実績は、残りが分かる', () => {
    const record = play(...FIELDS.slice(0, 4).map(f => ({ fieldId: f.id, itemTypes: ITEMS.slice(0, 4).map(i => i.id) })));
    expect(describeAchievementProgress('streak_5', record)).toBe('今 4連勝');
    expect(describeAchievementProgress('all_fields', record)).toBe('残り: Fortress・Bastion');
    expect(describeAchievementProgress('item_master', record)).toBe('残り: Magnet・Big');
    expect(describeAchievementProgress('perfect', record)).toBeUndefined();
  });
});
