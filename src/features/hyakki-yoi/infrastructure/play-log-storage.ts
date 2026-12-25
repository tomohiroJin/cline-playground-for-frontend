/**
 * プレイログの保存（localStorage）。面白さの判定用で、開発用の表示から読む。
 * 保存キー hyakki-yoi:v1 の配下の playLog.mitate に置く（進行の保存を足すときも同じキーの配下に置く）。
 */
import type { MitateRecord } from '../domain/play-log';

export const STORAGE_KEY = 'hyakki-yoi:v1';

/** 保存する見立ての記録。at は見立てた時刻（ISO 8601） */
export type MitateLogEntry = MitateRecord & { readonly at: string };

type Json = Readonly<Record<string, unknown>>;

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);

const isMitateLogEntry = (value: unknown): value is MitateLogEntry =>
  isObject(value) &&
  typeof value.puzzleId === 'string' &&
  typeof value.guessedId === 'string' &&
  typeof value.correct === 'boolean' &&
  typeof value.progress === 'number' &&
  typeof value.at === 'string';

/** 保存キーの中身を読む。無い・壊れているときは空のオブジェクトにする */
const readRoot = (storage: Storage): Json => {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? '{}');
    return isObject(parsed) ? parsed : {};
  } catch {
    // JSON として読めない内容は、保存が無いものとして扱う
    return {};
  }
};

/** 見立ての記録を読む。storage を省くと、ブラウザの localStorage を使う */
export const readMitateLog = (storage: Storage = window.localStorage): ReadonlyArray<MitateLogEntry> => {
  const { playLog } = readRoot(storage);
  const mitate = isObject(playLog) ? playLog.mitate : undefined;
  return Array.isArray(mitate) ? mitate.filter(isMitateLogEntry) : [];
};

/** 見立ての記録を末尾に足す。同じキーの配下のほかの項目は残す */
export const appendMitateLog = (entry: MitateLogEntry, storage: Storage = window.localStorage): void => {
  const root = readRoot(storage);
  const playLog = isObject(root.playLog) ? root.playLog : {};
  const next = { ...root, playLog: { ...playLog, mitate: [...readMitateLog(storage), entry] } };
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 容量切れや保存の禁止で書けなくても、遊びは止めない（ログが残らないだけ）
  }
};
