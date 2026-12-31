/**
 * 写した護符の紋の記録。紋は日付から作り直せるので、保存するのは日付だけ。
 */
import type { Grid } from './grid';
import { restoreSession } from './saved-progress';
import type { SavedPuzzles } from './saved-progress';
import { isPuzzleSolved } from './session';
import { createTalismanPuzzle, findTalismanDate, generateTalisman, toDateKey } from './talisman';

export type Crest = {
  /** YYYY-MM-DD */
  readonly date: string;
  readonly grid: Grid;
};

/** 残しておく紋の数。超えたら古い日から外す */
export const CREST_LIMIT = 30;

/** 暦にある日付の文字列（YYYY-MM-DD）か */
export const isCrestDate = (value: unknown): value is string => {
  const parts = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  return parts !== null && toDateKey(new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]))) === value;
};

/** 写した日を足す。新しい順に並べ、同じ日は1度だけ、上限まで */
export const addCrestDate = (dates: ReadonlyArray<string>, date: string): ReadonlyArray<string> =>
  dates.includes(date) ? dates : [...dates, date].sort().reverse().slice(0, CREST_LIMIT);

/** 日付から紋を作り直す */
export const listCrests = (dates: ReadonlyArray<string>): ReadonlyArray<Crest> =>
  dates.map((date) => ({ date, grid: generateTalisman(date).grid }));

const isSavedAsSolved = (date: string, saved: SavedPuzzles): boolean =>
  isPuzzleSolved(restoreSession([createTalismanPuzzle(date)], saved), 0);

/** 紋の日付を残していなかったころの保存から、写し終えた盤の日付を拾う */
export const recoverCrestDates = (dates: ReadonlyArray<string>, saved: SavedPuzzles): ReadonlyArray<string> =>
  Object.keys(saved)
    .map(findTalismanDate)
    .filter(isCrestDate)
    .filter((date) => !dates.includes(date) && isSavedAsSolved(date, saved))
    .reduce(addCrestDate, dates);
