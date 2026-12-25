/**
 * 暦（.docs/hyakki-20261225-01/reference.md 1章）。日替わりの盤面と、百鬼夜行日の「大行列」に使う。
 *
 *  - 日の干支は (ユリウス通日 + 49) mod 60（0 ＝ 甲子）。年月日の整数から求めるので、タイムゾーンでずれない
 *  - 百鬼夜行日は、月ごとに決まった十二支の日（『拾芥抄』）。月は、節気で区切る月（節月）で数える（一説）
 *  - 節入り日は 2026〜2030 年の表を持つ。表に無い年は、いちばん近い年の日付で近似する（isApproximate）
 * 今日の日付は、ここでは求めない（呼び出す側が、端末の現地日付の年・月・日を渡す）。
 */

/** グレゴリオ暦の年月日（month は 1〜12） */
export type CalendarDate = {
  readonly year: number;
  readonly month: number;
  readonly day: number;
};

const STEMS = [...'甲乙丙丁戊己庚辛壬癸'];
const BRANCHES = [...'子丑寅卯辰巳午未申酉戌亥'];

/** グレゴリオ暦の年月日から、ユリウス通日（整数）を求める */
export const toJulianDayNumber = ({ year, month, day }: CalendarDate): number => {
  const shift = Math.floor((14 - month) / 12);
  const shiftedYear = year + 4800 - shift;
  const shiftedMonth = month + 12 * shift - 3;
  return (
    day +
    Math.floor((153 * shiftedMonth + 2) / 5) +
    365 * shiftedYear +
    Math.floor(shiftedYear / 4) -
    Math.floor(shiftedYear / 100) +
    Math.floor(shiftedYear / 400) -
    32045
  );
};

export type DayKanshi = {
  /** 0 ＝ 甲子 〜 59 ＝ 癸亥 */
  readonly index: number;
  /** 「癸酉」のような2字 */
  readonly name: string;
  /** 十二支（1字） */
  readonly branch: string;
};

/** 日の干支 */
export const dayKanshiOf = (date: CalendarDate): DayKanshi => {
  const index = (((toJulianDayNumber(date) + 49) % 60) + 60) % 60;
  const branch = BRANCHES[index % 12];
  return { index, name: `${STEMS[index % 10]}${branch}`, branch };
};

/**
 * 節入り日（日本時間）。年ごとに、小寒・立春・啓蟄・清明・立夏・芒種・小暑・立秋・白露・寒露・立冬・大雪 の [月, 日]。
 * 2026・2027年は国立天文台の暦要項、2028年は同じく長期版の計算値、2029・2030年は民間の計算値（予測）。
 */
const SETSU_DAYS: Readonly<Record<number, ReadonlyArray<number>>> = {
  2026: [5, 4, 5, 5, 5, 6, 7, 7, 7, 8, 7, 7],
  2027: [5, 4, 6, 5, 6, 6, 7, 8, 8, 8, 8, 7],
  2028: [6, 4, 5, 4, 5, 5, 6, 7, 7, 8, 7, 6],
  2029: [5, 3, 5, 4, 5, 5, 7, 7, 7, 8, 7, 7],
  2030: [5, 4, 5, 5, 5, 5, 7, 7, 7, 8, 7, 7],
};

const FIRST_TABLE_YEAR = 2026;
const LAST_TABLE_YEAR = 2030;

// 表に無い年は、いちばん近い年の節入り日で近似する
const setsuDaysOf = (year: number): ReadonlyArray<number> =>
  SETSU_DAYS[Math.min(Math.max(year, FIRST_TABLE_YEAR), LAST_TABLE_YEAR)];

export type SetsuMonth = {
  /** 節月（1〜12）。立春から1月、小寒から12月 */
  readonly month: number;
  /** 節入り日の表に無い年で、近い年の日付で近似したか */
  readonly isApproximate: boolean;
};

/** 節気で区切る月（節月） */
export const setsuMonthOf = ({ year, month, day }: CalendarDate): SetsuMonth => {
  // 新暦 m 月の節入り（1月は小寒＝節月12月の始まり、2月は立春＝節月1月の始まり…）を過ぎていれば、節月は m − 1
  const hasEntered = day >= setsuDaysOf(year)[month - 1];
  const setsuMonth = ((month - 2 + (hasEntered ? 0 : -1) + 24) % 12) + 1;
  return { month: setsuMonth, isApproximate: year < FIRST_TABLE_YEAR || year > LAST_TABLE_YEAR };
};

/** 百鬼夜行日に当たる十二支。節月の 1・2月、3・4月、… の組ごと */
const YAGYO_BRANCHES = [...'子午巳戌未辰'];

/** その節月に、百鬼夜行日に当たる十二支 */
export const yagyoBranchOf = (setsuMonth: number): string => YAGYO_BRANCHES[Math.floor((setsuMonth - 1) / 2)];

/** 百鬼夜行日か（その夜の日付は、日没時点の暦日で数える） */
export const isHyakkiYagyoDay = (date: CalendarDate): boolean =>
  dayKanshiOf(date).branch === yagyoBranchOf(setsuMonthOf(date).month);

/** 日替わりの盤面の番号（シード）。同じ日は、どの端末でも同じ番号になる */
export const dailySeedOf = ({ year, month, day }: CalendarDate): number => year * 10000 + month * 100 + day;

const pad = (value: number, length: number): string => String(value).padStart(length, '0');

/** 「2027-01-01」の形。保存のキーと、URL の ?date= に使う */
export const toDateKey = ({ year, month, day }: CalendarDate): string => `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;

/** その月の日数 */
export const daysInMonth = (year: number, month: number): number =>
  toJulianDayNumber({ year: month === 12 ? year + 1 : year, month: month === 12 ? 1 : month + 1, day: 1 }) -
  toJulianDayNumber({ year, month, day: 1 });

/** 「2027-01-01」の形を読む。実在しない日付や、形の違う文字列は undefined */
export const parseDateKey = (text: string): CalendarDate | undefined => {
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(text);
  if (matched === null) return undefined;
  const [year, month, day] = [Number(matched[1]), Number(matched[2]), Number(matched[3])];
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month) ? { year, month, day } : undefined;
};

/** 曜日（0 ＝ 日曜） */
export const weekdayOf = (date: CalendarDate): number => (toJulianDayNumber(date) + 1) % 7;

/** date のあと（その日は含まない）で、いちばん近い百鬼夜行日 */
export const nextHyakkiYagyoDayAfter = (date: CalendarDate): CalendarDate => {
  // 十二支は12日で一巡りし、当たる十二支が替わるのは2か月に1度なので、長くても数十日のうちに見つかる
  const candidates = Array.from({ length: 80 }, (_, index) => addDays(date, index + 1));
  return candidates.find(isHyakkiYagyoDay) ?? candidates[candidates.length - 1];
};

/** n 日後の日付 */
export const addDays = (date: CalendarDate, days: number): CalendarDate => fromJulianDayNumber(toJulianDayNumber(date) + days);

/** ユリウス通日から、グレゴリオ暦の年月日を求める */
export const fromJulianDayNumber = (julianDay: number): CalendarDate => {
  const a = julianDay + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  return {
    year: 100 * b + d - 4800 + Math.floor(m / 10),
    month: m + 3 - 12 * Math.floor(m / 10),
    day: e - Math.floor((153 * m + 2) / 5) + 1,
  };
};
