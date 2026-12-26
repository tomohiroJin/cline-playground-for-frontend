/**
 * 「本日の一枚」と鑑定メダルの保存のテスト
 */
import { LocalDailyRecordStorage } from './daily-records-store';
import { LocalMedalStorage } from './medal-store';
import { DailyRecord } from '../../domain/daily/daily-record';

const daily: DailyRecord = {
  date: '20261226',
  imageId: 'img',
  division: 4,
  bestScore: 8000,
  bestRank: '★★★',
  bestTime: 180,
  bestMoves: 120,
  clearCount: 1,
};

beforeEach(() => localStorage.clear());

describe('LocalDailyRecordStorage', () => {
  it('保存した記録を、作り直したストアでも読める', () => {
    new LocalDailyRecordStorage().save(daily);
    expect(new LocalDailyRecordStorage().getAll()).toEqual([daily]);
  });

  it('同じ日は置き換え、別の日は残す', () => {
    const store = new LocalDailyRecordStorage();
    store.save({ ...daily, date: '20261225' });
    store.save(daily);
    store.save({ ...daily, clearCount: 2 });
    expect(store.getAll().map(r => [r.date, r.clearCount])).toEqual([
      ['20261225', 1],
      ['20261226', 2],
    ]);
  });

  it('壊れた項目は読み飛ばす', () => {
    localStorage.setItem('puzzle_daily_records', JSON.stringify([null, { date: 'x' }, daily]));
    expect(new LocalDailyRecordStorage().getAll()).toEqual([daily]);
  });
});

describe('LocalMedalStorage', () => {
  it('作品×難易度ごとに1つ持つ', () => {
    const store = new LocalMedalStorage();
    store.save({ imageId: 'img', division: 4, medal: 'silver' });
    store.save({ imageId: 'img', division: 3, medal: 'bronze' });
    store.save({ imageId: 'img', division: 4, medal: 'gold' });
    expect(new LocalMedalStorage().getAll()).toEqual([
      { imageId: 'img', division: 3, medal: 'bronze' },
      { imageId: 'img', division: 4, medal: 'gold' },
    ]);
  });

  it('壊れた項目は読み飛ばす', () => {
    localStorage.setItem(
      'puzzle_medals',
      JSON.stringify([1, { imageId: 'img', division: 4, medal: 'platinum' }])
    );
    expect(new LocalMedalStorage().getAll()).toEqual([]);
  });
});
