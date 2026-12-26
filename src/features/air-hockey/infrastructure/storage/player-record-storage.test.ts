import { createPlayerRecord, type PlayerRecord } from '../../domain/player-record';
import { getPlayerRecord, savePlayerRecord } from './player-record-storage';
import { saveStreakRecord } from './streak-record-storage';

const record: PlayerRecord = {
  winStreak: 2,
  bestStreak: 4,
  itemTypes: ['split', 'big'],
  fields: { classic: { wins: 3, losses: 1 } },
  opponents: { rookie: { wins: 3, losses: 1 } },
  fastestWins: { 3: 42000 },
};

describe('一人用の戦績の保存', () => {
  beforeEach(() => localStorage.clear());

  it('保存したものを、そのまま読み込む', () => {
    savePlayerRecord(record);
    expect(getPlayerRecord()).toEqual(record);
  });

  it('何も無ければ、空の戦績を返す', () => {
    expect(getPlayerRecord()).toEqual(createPlayerRecord());
  });

  it('戦績を保存する前の版で続いていた連勝を引き継ぐ', () => {
    saveStreakRecord({ winStreak: 4, loseStreak: 0 });
    expect(getPlayerRecord()).toEqual({ ...createPlayerRecord(), winStreak: 4, bestStreak: 4 });
  });

  it.each(['null', '3', '[]', '{壊れた'])('読めないデータ（%s）なら、空の戦績を返す', raw => {
    localStorage.setItem('ah_player_record', raw);
    expect(getPlayerRecord()).toEqual(createPlayerRecord());
  });

  it('一部の項目が壊れていても、ほかの記録は残る', () => {
    localStorage.setItem('ah_player_record', JSON.stringify({
      ...record, itemTypes: ['split', 'unknown'], fields: { ...record.fields, wide: { wins: '1' } }, fastestWins: 'x',
    }));
    expect(getPlayerRecord()).toEqual({ ...record, itemTypes: ['split'], fastestWins: {} });
  });
});
