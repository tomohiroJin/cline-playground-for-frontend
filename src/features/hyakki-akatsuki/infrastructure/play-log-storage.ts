/**
 * プレイログを localStorage に置く。開発用の記録なので、読めない・書けないときは黙って空として扱う。
 */
import type { PlayLog, PlayLogRepository } from '../application/play-log';

/** ゲームの保存キー `hyakki-akatsuki:v1` の配下 */
export const PLAY_LOG_KEY = 'hyakki-akatsuki:v1:play-log';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

// 形だけを確かめる（開発用の記録なので、中身の値までは検証しない）
const isPlayLog = (value: unknown): value is PlayLog =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.status === 'string' &&
  typeof value.score === 'number' &&
  Array.isArray(value.turns) &&
  value.turns.every(isRecord);

const parseLogs = (raw: string): ReadonlyArray<PlayLog> => {
  const parsed: unknown = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed.filter(isPlayLog) : [];
};

export const playLogStorage: PlayLogRepository = {
  load: () => {
    try {
      const raw = localStorage.getItem(PLAY_LOG_KEY);
      return raw === null ? [] : parseLogs(raw);
    } catch {
      return [];
    }
  },
  save: (logs) => {
    try {
      localStorage.setItem(PLAY_LOG_KEY, JSON.stringify(logs));
    } catch {
      // 保存できない環境（容量切れ、保存の禁止）でも、ゲームは止めない
    }
  },
};
