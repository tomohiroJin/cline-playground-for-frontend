import { EMPTY_RECORDS, mergeRecords } from './records';

describe('mergeRecords', () => {
  it('良くなった項目だけを取り込む', () => {
    const base = { bestLoop: 3, trueEnd: true, noDamageLoops: 1, maxCombo: 9 };
    expect(mergeRecords(base, { bestLoop: 2, trueEnd: false, maxCombo: 12 })).toEqual({ ...base, maxCombo: 12 });
  });

  it('良くなった項目が無ければ、同じものを返す', () => {
    const base = { ...EMPTY_RECORDS, bestLoop: 3 };
    expect(mergeRecords(base, { bestLoop: 3, trueEnd: false })).toBe(base);
  });
});
