/**
 * 通算の成績リポジトリのテスト
 */
import { createHistoryEntry } from '../../domain/testing/test-factories';
import { LifetimeTotalsRepository } from './lifetime-totals-repository';
import { LocalStorageAdapter } from './local-storage-adapter';

const KEY = 'aqs_lifetime_totals';
const history = [createHistoryEntry({ totalCorrect: 12, teamTypeId: 'agile' })];

describe('LifetimeTotalsRepository', () => {
  let repository: LifetimeTotalsRepository;
  beforeEach(() => {
    localStorage.clear();
    repository = new LifetimeTotalsRepository(new LocalStorageAdapter());
  });

  it('まだ保存が無ければ、今ある履歴の合計を返す', () => {
    expect(repository.load(history)).toEqual({ playCount: 1, totalCorrect: 12, teamTypeIds: ['agile'] });
  });

  it('保存があれば、履歴は足さない', () => {
    const totals = { playCount: 30, totalCorrect: 480, teamTypeIds: ['forming'] };
    repository.save(totals);
    expect(repository.load(history)).toEqual(totals);
  });

  it.each([
    ['壊れた文字列', '{'],
    ['別の型', '"abc"'],
    ['項目が足りない', '{"playCount":3}'],
    ['数でない値', '{"playCount":3,"totalCorrect":null,"teamTypeIds":[]}'],
  ])('保存が読めない（%s）ときは、履歴の合計に戻る', (_name, raw) => {
    localStorage.setItem(KEY, raw);
    expect(repository.load(history).totalCorrect).toBe(12);
  });
});
