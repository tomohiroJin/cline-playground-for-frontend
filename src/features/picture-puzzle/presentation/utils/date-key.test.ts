import { formatDateKey, toDateKey } from './date-key';

describe('date-key', () => {
  it('利用者の地域の日付を8桁にする', () => {
    expect(toDateKey(new Date(2026, 0, 5, 23, 59))).toBe('20260105');
  });

  it('区切りを入れて表す', () => {
    expect(formatDateKey('20260105')).toBe('2026/01/05');
  });
});
