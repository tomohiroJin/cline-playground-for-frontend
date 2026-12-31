/**
 * 日替わりの盤面（今夜の盤面）と、その記録。
 *  - 番号は日付から決まる（同じ日は、どの端末でも同じ盤面）
 *  - 百鬼夜行日に当たる日は「大行列」（各刻の行列が1体多い）
 *  - 記録は、日付ごとに、夜が終わったときのいちばん良い得点を残す（途中の刻からやり直した夜は残さない）
 */
import { dailySeedOf, dayKanshiOf, isHyakkiYagyoDay, parseDateKey, setsuMonthOf, toDateKey } from '../domain/calendar';
import type { CalendarDate } from '../domain/calendar';
import type { ProcessionScale } from '../domain/rules';
import { isRetried, nightStatusOf } from './session';
import type { Session } from './session';

/** ある日の夜の盤面の決まり */
export type Tonight = {
  readonly date: CalendarDate;
  /** 「2027-01-01」の形（記録のキー） */
  readonly dateKey: string;
  /** 盤面の番号（シード） */
  readonly seed: number;
  /** 百鬼夜行日なら grand（大行列） */
  readonly scale: ProcessionScale;
  readonly isYagyoDay: boolean;
  /** 日の干支（「癸酉」など） */
  readonly kanshi: string;
  /** 節月（1〜12） */
  readonly setsuMonth: number;
  /** 節入り日の表に無い年で、近似したか */
  readonly isApproximate: boolean;
};

export const tonightOf = (date: CalendarDate): Tonight => {
  const isYagyoDay = isHyakkiYagyoDay(date);
  const setsu = setsuMonthOf(date);
  return {
    date,
    dateKey: toDateKey(date),
    seed: dailySeedOf(date),
    scale: isYagyoDay ? 'grand' : 'usual',
    isYagyoDay,
    kanshi: dayKanshiOf(date).name,
    setsuMonth: setsu.month,
    isApproximate: setsu.isApproximate,
  };
};

/** 稽古の盤面（日替わりでない盤面）の番号は、この数より小さくする。日替わりの番号（8桁）と重ならない */
export const PRACTICE_SEED_RANGE = 1_000_000;

/** 今夜の盤面から「別の盤面」へ移るときの、最初の稽古の番号（明日の日替わりの盤面を先に見せない） */
export const firstPracticeSeedOf = (tonight: Tonight): number => (tonight.seed % PRACTICE_SEED_RANGE) + 1;

export type DailyResult = 'survived' | 'caught';

export type DailyEntry = {
  readonly score: number;
  readonly result: DailyResult;
};

/** 日付（「2027-01-01」の形）ごとの記録 */
export type DailyRecord = Readonly<Record<string, DailyEntry>>;

export type DailyRepository = {
  readonly load: () => DailyRecord;
  readonly save: (record: DailyRecord) => void;
};

/** 残しておく日数（新しいほうから） */
export const DAILY_RECORD_LIMIT = 62;

const keepLatest = (record: DailyRecord): DailyRecord =>
  Object.fromEntries(
    Object.entries(record)
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .slice(0, DAILY_RECORD_LIMIT)
  );

/**
 * 夜が終わっていれば、その日の記録に重ねる（得点が前より高いときだけ書き換える）。
 * 変わらなければ、元の record をそのまま返す。
 */
export const mergeDaily = (record: DailyRecord, dateKey: string, session: Session): DailyRecord => {
  const status = nightStatusOf(session);
  if (isRetried(session) || (status !== 'survived' && status !== 'caught')) return record;
  const previous = record[dateKey];
  if (previous !== undefined && previous.score >= session.game.score) return record;
  return keepLatest({ ...record, [dateKey]: { score: session.game.score, result: status } });
};

const isEntry = (value: unknown): value is DailyEntry => {
  if (typeof value !== 'object' || value === null) return false;
  const { score, result } = value as { readonly score?: unknown; readonly result?: unknown };
  return typeof score === 'number' && Number.isInteger(score) && score >= 0 && (result === 'survived' || result === 'caught');
};

/** 保存してあった値を読む。形が合わなければ（壊れていれば）undefined */
export const parseDaily = (value: unknown): DailyRecord | undefined => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const entries = Object.entries(value);
  return entries.every(([key, entry]) => parseDateKey(key) !== undefined && isEntry(entry))
    ? keepLatest(Object.fromEntries(entries.map(([key, entry]): [string, DailyEntry] => [key, { score: entry.score, result: entry.result }])))
    : undefined;
};
