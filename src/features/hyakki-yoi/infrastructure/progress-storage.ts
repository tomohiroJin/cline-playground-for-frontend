/**
 * 進行と設定の保存（localStorage）。保存キー hyakki-yoi:v1 の配下の progress に置く。
 * ここでは JSON としての形だけを確かめる。盤面の大きさなど問題との整合は、domain の restoreSession が確かめる。
 */
import { isInterludeId, isOwnNoteId } from '../domain/stories';
import type { InterludeId, OwnNoteId } from '../domain/stories';
import type { SavedAttempt, SavedPuzzle, SavedPuzzles } from '../domain/saved-progress';
import { addCrestDate, isCrestDate } from '../domain/talisman-crests';
import { isObject, readRoot, writeRootEntry } from './storage-root';
import type { Json } from './storage-root';

export type SavedProgress = {
  /** 導入を見終えたか。見終えていれば、次からは絵巻の画面で始める */
  readonly introSeen: boolean;
  readonly puzzles: SavedPuzzles;
  /** 完成した行・列に×を置く設定 */
  readonly autoCross: boolean;
  /** 結末を見終えたか。見終えていれば、12体がそろっていても絵巻の画面で始める */
  readonly endingSeen: boolean;
  /** 護符の紋（日替わり）の盤面。id に日付が入るので、日が変わると前の日のぶんは使われず、次の保存で消える */
  readonly talisman: SavedPuzzles;
  /** 自動で出し終えた幕間。まだ無ければ項目ごと無い */
  readonly seenInterludes?: ReadonlyArray<InterludeId>;
  /** 結末で選んだ自分の控え。選んでいなければ項目ごと無い */
  readonly ownNote?: OwnNoteId;
  /** 解く順番の版（SOLVE_ORDER_EDITION）。順番を変える前の保存には無い */
  readonly solveOrder?: number;
  /** 写した護符の紋の日付。新しい順。紋の形は日付から作り直す。無ければ項目ごと無い */
  readonly crestDates?: ReadonlyArray<string>;
};

/** 盤面と見立ての経過がそろっているか。ほかの項目は dropBroken… で1つずつ確かめる */
const isSavedAttempt = (value: unknown): value is SavedAttempt & Json =>
  isObject(value) &&
  Array.isArray(value.board) &&
  value.board.every((row) => typeof row === 'string') &&
  typeof value.missCount === 'number' &&
  (value.hitProgress === undefined || typeof value.hitProgress === 'number');

const isString = (value: unknown): value is string => typeof value === 'string';

/** 盤面と回数のほかの項目がおかしいときは、その項目だけを無視する（盤面は残す） */
const dropBrokenItems = ({ board, missCount, hitProgress, mitateOpened, missedIds, readCount }: SavedAttempt & Json): SavedAttempt => {
  const missed = Array.isArray(missedIds) ? missedIds.filter(isString) : [];
  return {
    board,
    missCount,
    ...(hitProgress === undefined ? {} : { hitProgress }),
    ...(mitateOpened === true ? { mitateOpened } : {}),
    ...(missed.length === 0 ? {} : { missedIds: missed }),
    ...(typeof readCount === 'number' ? { readCount } : {}),
  };
};

const toSavedPuzzle = (saved: SavedAttempt & Json): SavedPuzzle => ({
  ...dropBrokenItems(saved),
  ...(typeof saved.edition === 'number' ? { edition: saved.edition } : {}),
  ...(saved.renewed === true ? { renewed: true } : {}),
  ...(saved.keptOpen === true ? { keptOpen: true } : {}),
  ...(isSavedAttempt(saved.recopy) ? { recopy: dropBrokenItems(saved.recopy) } : {}),
});

const readSavedPuzzles = (value: unknown): SavedPuzzles =>
  isObject(value)
    ? Object.fromEntries(
        Object.entries(value).flatMap(([id, saved]) => (isSavedAttempt(saved) ? [[id, toSavedPuzzle(saved)] as const] : [])),
      )
    : {};

/** 物語の進み具合。知らない値は捨て、無ければ項目ごと付けない */
const readStoryProgress = ({ seenInterludes, ownNote }: Json): Pick<SavedProgress, 'seenInterludes' | 'ownNote'> => {
  const seen = Array.isArray(seenInterludes) ? seenInterludes.filter(isInterludeId) : [];
  return { ...(seen.length > 0 ? { seenInterludes: seen } : {}), ...(isOwnNoteId(ownNote) ? { ownNote } : {}) };
};

/** 写した護符の紋の日付。日付として読めない値は捨てる */
const readCrestDates = ({ crestDates }: Json): Pick<SavedProgress, 'crestDates'> => {
  const dates = Array.isArray(crestDates) ? crestDates.filter(isCrestDate).reduce(addCrestDate, []) : [];
  return dates.length > 0 ? { crestDates: dates } : {};
};

/** 進行を読む。無い・壊れている項目は、最初の状態として扱う */
export const readProgress = (storage: Storage = window.localStorage): SavedProgress => {
  const { progress } = readRoot(storage);
  return isObject(progress)
    ? {
        introSeen: progress.introSeen === true,
        puzzles: readSavedPuzzles(progress.puzzles),
        autoCross: progress.autoCross !== false,
        endingSeen: progress.endingSeen === true,
        talisman: readSavedPuzzles(progress.talisman),
        ...readStoryProgress(progress),
        ...(typeof progress.solveOrder === 'number' ? { solveOrder: progress.solveOrder } : {}),
        ...readCrestDates(progress),
      }
    : { introSeen: false, puzzles: {}, autoCross: true, endingSeen: false, talisman: {} };
};

export const writeProgress = (progress: SavedProgress, storage: Storage = window.localStorage): void =>
  writeRootEntry(storage, 'progress', progress);
