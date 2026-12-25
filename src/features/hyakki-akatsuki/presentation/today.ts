/**
 * 今日の日付。端末の現地日付の年・月・日をそのまま使う（ミリ秒から求めると、タイムゾーンで1日ずれることがある）。
 */
import type { CalendarDate } from '../domain/calendar';

export const readDeviceToday = (now: Date = new Date()): CalendarDate => ({
  year: now.getFullYear(),
  month: now.getMonth() + 1,
  day: now.getDate(),
});
