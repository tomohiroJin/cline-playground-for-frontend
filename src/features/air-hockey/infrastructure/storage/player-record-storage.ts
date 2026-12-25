/**
 * 一人用の戦績の保存・読み込み
 */
import { ITEMS } from '../../domain/config';
import { createPlayerRecord, type PlayerRecord, type WinLoss } from '../../domain/player-record';
import { getStreakRecord } from './streak-record-storage';

const STORAGE_KEY = 'ah_player_record';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

const isWinLoss = (value: unknown): value is WinLoss => isObject(value) && isCount(value.wins) && isCount(value.losses);

/** 形の合う項目だけを残す（1つ壊れていても、ほかの記録は消さない） */
const pickEntries = <T>(value: unknown, isValid: (entry: unknown) => entry is T): Record<string, T> =>
  Object.fromEntries(
    Object.entries(isObject(value) ? value : {}).filter((entry): entry is [string, T] => isValid(entry[1]))
  );

const parseRecord = (raw: string | null): PlayerRecord | undefined => {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : undefined;
    if (!isObject(parsed)) return undefined;
    const { winStreak, bestStreak, itemTypes, fields, opponents, fastestWins } = parsed;
    const streak = isCount(winStreak) ? winStreak : 0;
    return {
      winStreak: streak,
      bestStreak: Math.max(streak, isCount(bestStreak) ? bestStreak : 0),
      itemTypes: Array.isArray(itemTypes) ? ITEMS.map(i => i.id).filter(id => itemTypes.includes(id)) : [],
      fields: pickEntries(fields, isWinLoss),
      opponents: pickEntries(opponents, isWinLoss),
      fastestWins: pickEntries(fastestWins, isCount),
    };
  } catch {
    return undefined;
  }
};

/** 戦績を読み込む（まだ無ければ、難易度の提案のために保存してきた連勝数を引き継ぐ） */
export const getPlayerRecord = (): PlayerRecord =>
  parseRecord(localStorage.getItem(STORAGE_KEY)) ?? createPlayerRecord(getStreakRecord().winStreak);

/** 戦績を保存する */
export const savePlayerRecord = (record: PlayerRecord): void => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
};
