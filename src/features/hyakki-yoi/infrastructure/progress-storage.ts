/**
 * 進行と設定の保存（localStorage）。保存キー hyakki-yoi:v1 の配下の progress に置く。
 * ここでは JSON としての形だけを確かめる。盤面の大きさなど問題との整合は、domain の restoreSession が確かめる。
 */
import type { SavedPuzzle, SavedPuzzles } from '../domain/saved-progress';
import { isObject, readRoot, writeRootEntry } from './storage-root';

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
};

const isSavedPuzzle = (value: unknown): value is SavedPuzzle =>
  isObject(value) &&
  Array.isArray(value.board) &&
  value.board.every((row) => typeof row === 'string') &&
  typeof value.missCount === 'number' &&
  (value.hitProgress === undefined || typeof value.hitProgress === 'number');

const readSavedPuzzles = (value: unknown): SavedPuzzles =>
  isObject(value)
    ? Object.fromEntries(Object.entries(value).filter((entry): entry is [string, SavedPuzzle] => isSavedPuzzle(entry[1])))
    : {};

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
      }
    : { introSeen: false, puzzles: {}, autoCross: true, endingSeen: false, talisman: {} };
};

export const writeProgress = (progress: SavedProgress, storage: Storage = window.localStorage): void =>
  writeRootEntry(storage, 'progress', progress);
