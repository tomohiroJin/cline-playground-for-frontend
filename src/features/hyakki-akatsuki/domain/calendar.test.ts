import {
  addDays,
  dailySeedOf,
  dayKanshiOf,
  daysInMonth,
  fromJulianDayNumber,
  isHyakkiYagyoDay,
  nextHyakkiYagyoDayAfter,
  parseDateKey,
  setsuMonthOf,
  toDateKey,
  toJulianDayNumber,
  weekdayOf,
  yagyoBranchOf,
} from './calendar';
import type { CalendarDate } from './calendar';

const date = (text: string): CalendarDate => {
  const parsed = parseDateKey(text);
  if (parsed === undefined) throw new Error(`日付として読めない: ${text}`);
  return parsed;
};

// reference.md「検算用の日付」。百鬼夜行日かどうかは、書いてある日だけ確かめる
const CHECK_DATES: ReadonlyArray<readonly [string, string, boolean | undefined]> = [
  ['2000-01-01', '戊午', undefined],
  ['2026-01-01', '乙亥', undefined],
  ['2026-02-04', '己酉', undefined],
  ['2026-12-23', '辛未', undefined],
  ['2026-12-25', '癸酉', undefined],
  ['2027-01-01', '庚辰', true],
  ['2027-01-09', '戊子', false],
  ['2027-01-13', '壬辰', true],
  ['2027-01-25', '甲辰', true],
  ['2027-02-02', '壬子', false],
  ['2027-02-06', '丙辰', false],
  ['2027-02-14', '甲子', true],
  ['2028-01-01', '乙酉', undefined],
  ['2030-01-01', '丙申', undefined],
];

describe('calendar（暦）', () => {
  describe('ユリウス通日', () => {
    it('2000-01-01 は 2451545', () => {
      expect(toJulianDayNumber(date('2000-01-01'))).toBe(2451545);
    });

    it('ユリウス通日から年月日に戻せる（うるう年の2月末をまたいでも）', () => {
      ['2000-01-01', '2026-12-25', '2028-02-29', '2028-03-01', '2027-12-31', '2100-02-28'].forEach((text) => {
        expect(toDateKey(fromJulianDayNumber(toJulianDayNumber(date(text))))).toBe(text);
      });
    });
  });

  describe('日の干支（検算用の14日）', () => {
    it.each(CHECK_DATES)('%s は %s', (text, kanshi) => {
      expect(dayKanshiOf(date(text)).name).toBe(kanshi);
    });

    it('60日で一巡りする', () => {
      expect(dayKanshiOf(addDays(date('2026-12-25'), 60)).name).toBe('癸酉');
      expect(dayKanshiOf(addDays(date('2026-12-25'), 1)).name).toBe('甲戌');
    });
  });

  describe('節月（節気で区切る月）', () => {
    it.each([
      ['2026-12-06', 10, '大雪の前の日'],
      ['2026-12-07', 11, '大雪'],
      ['2027-01-04', 11, '小寒の前の日'],
      ['2027-01-05', 12, '小寒'],
      ['2027-02-03', 12, '立春の前の日'],
      ['2027-02-04', 1, '立春'],
      ['2029-02-03', 1, '2029年の立春は 2/3'],
      ['2029-02-02', 12, '2029年の立春の前の日'],
      ['2027-04-05', 3, '清明'],
      ['2027-08-07', 6, '2027年の立秋は 8/8'],
      ['2027-08-08', 7, '立秋'],
    ] as const)('%s は節月 %d 月（%s）', (text, month, _note) => {
      expect(setsuMonthOf(date(text))).toEqual({ month, isApproximate: false });
    });

    it('表に無い年は、いちばん近い年の節入り日で近似し、その印を付ける', () => {
      expect(setsuMonthOf(date('2031-02-04'))).toEqual({ month: 1, isApproximate: true });
      expect(setsuMonthOf(date('2031-02-03'))).toEqual({ month: 12, isApproximate: true });
      expect(setsuMonthOf(date('2025-02-03'))).toEqual({ month: 12, isApproximate: true });
    });
  });

  describe('百鬼夜行日', () => {
    it('当たる十二支は、節月の 1・2月が子、3・4月が午、5・6月が巳、7・8月が戌、9・10月が未、11・12月が辰', () => {
      expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(yagyoBranchOf).join('')).toBe('子子午午巳巳戌戌未未辰辰');
    });

    it.each(CHECK_DATES.filter(([, , isYagyo]) => isYagyo !== undefined))('%s（%s）は、当たるか: %s', (text, _kanshi, isYagyo) => {
      expect(isHyakkiYagyoDay(date(text))).toBe(isYagyo);
    });

    it('2027年1月（新暦）に当たるのは、1日・13日・25日だけ', () => {
      const days = Array.from({ length: 31 }, (_, index) => index + 1).filter((day) => isHyakkiYagyoDay({ year: 2027, month: 1, day }));

      expect(days).toEqual([1, 13, 25]);
    });

    it('次の百鬼夜行日を、その日を含めずに探す', () => {
      expect(toDateKey(nextHyakkiYagyoDayAfter(date('2026-12-25')))).toBe('2027-01-01');
      expect(toDateKey(nextHyakkiYagyoDayAfter(date('2027-01-01')))).toBe('2027-01-13');
      // 立春をまたぐと、当たる十二支が辰から子に替わる
      expect(toDateKey(nextHyakkiYagyoDayAfter(date('2027-01-25')))).toBe('2027-02-14');
    });
  });

  describe('日替わりの番号', () => {
    it('年月日を並べた8桁の番号になる', () => {
      expect(dailySeedOf(date('2026-12-25'))).toBe(20261225);
      expect(dailySeedOf(date('2027-01-01'))).toBe(20270101);
    });

    it('日が違えば、番号も違う', () => {
      const seeds = Array.from({ length: 400 }, (_, index) => dailySeedOf(addDays(date('2026-12-25'), index)));

      expect(new Set(seeds).size).toBe(400);
    });
  });

  describe('日付の文字列', () => {
    it('年月日を「2027-01-01」の形にする', () => {
      expect(toDateKey({ year: 2027, month: 1, day: 1 })).toBe('2027-01-01');
    });

    it.each(['2027-1-1', '2027/01/01', '20270101', '', 'きょう', '2027-13-01', '2027-00-10', '2027-02-29', '2027-04-31', '2027-01-00'])(
      '%s は日付として読まない',
      (text) => {
        expect(parseDateKey(text)).toBeUndefined();
      }
    );

    it('うるう年の 2/29 は読める', () => {
      expect(parseDateKey('2028-02-29')).toEqual({ year: 2028, month: 2, day: 29 });
    });
  });

  describe('月の日数と曜日', () => {
    it('月の日数（うるう年の2月、年をまたぐ12月）', () => {
      expect([daysInMonth(2027, 2), daysInMonth(2028, 2), daysInMonth(2026, 12), daysInMonth(2027, 4)]).toEqual([28, 29, 31, 30]);
    });

    it('2026-12-25 は金曜、2027-01-01 も金曜、2000-01-01 は土曜', () => {
      expect([weekdayOf(date('2026-12-25')), weekdayOf(date('2027-01-01')), weekdayOf(date('2000-01-01'))]).toEqual([5, 5, 6]);
    });
  });
});
