import { readDeviceToday } from './today';

describe('today（今日の日付）', () => {
  it('端末の現地日付の年・月・日を返す（月は 1〜12）', () => {
    expect(readDeviceToday(new Date(2027, 0, 1, 23, 59))).toEqual({ year: 2027, month: 1, day: 1 });
    expect(readDeviceToday(new Date(2026, 11, 25, 0, 0))).toEqual({ year: 2026, month: 12, day: 25 });
  });

  it('時刻を渡さなければ、いまの日付を返す', () => {
    jest.useFakeTimers().setSystemTime(new Date(2028, 1, 29, 12, 0));

    expect(readDeviceToday()).toEqual({ year: 2028, month: 2, day: 29 });

    jest.useRealTimers();
  });
});
