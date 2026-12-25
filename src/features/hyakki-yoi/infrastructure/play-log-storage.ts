/**
 * プレイログの保存（localStorage）。面白さの判定用で、開発用の表示から読む。
 * 保存キー hyakki-yoi:v1 の配下の playLog.mitate に置く（進行の保存を足すときも同じキーの配下に置く）。
 */
import type { MitateRecord } from '../domain/play-log';
import { isObject, readRoot, writeRootEntry } from './storage-root';

/** 保存する見立ての記録。at は見立てた時刻（ISO 8601） */
export type MitateLogEntry = MitateRecord & { readonly at: string };

const isMitateLogEntry = (value: unknown): value is MitateLogEntry =>
  isObject(value) &&
  typeof value.puzzleId === 'string' &&
  typeof value.guessedId === 'string' &&
  typeof value.correct === 'boolean' &&
  typeof value.progress === 'number' &&
  typeof value.at === 'string';

/** 見立ての記録を読む。storage を省くと、ブラウザの localStorage を使う */
export const readMitateLog = (storage: Storage = window.localStorage): ReadonlyArray<MitateLogEntry> => {
  const { playLog } = readRoot(storage);
  const mitate = isObject(playLog) ? playLog.mitate : undefined;
  return Array.isArray(mitate) ? mitate.filter(isMitateLogEntry) : [];
};

/** 見立ての記録を末尾に足す。同じキーの配下のほかの項目は残す */
export const appendMitateLog = (entry: MitateLogEntry, storage: Storage = window.localStorage): void => {
  const { playLog } = readRoot(storage);
  writeRootEntry(storage, 'playLog', {
    ...(isObject(playLog) ? playLog : {}),
    mitate: [...readMitateLog(storage), entry],
  });
};
