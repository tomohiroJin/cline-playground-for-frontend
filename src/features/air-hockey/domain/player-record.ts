/**
 * 一人用の戦績（連勝・フィールド別・相手別・最短勝利・集めたアイテム）
 */
import { FIELDS, ITEMS } from './config';
import type { ItemType } from './types';

export type WinLoss = { wins: number; losses: number };

export type PlayerRecord = {
  winStreak: number;
  bestStreak: number;
  /** これまでに取ったアイテムの種類（重複なし） */
  itemTypes: ItemType[];
  /** フィールド ID ごとの勝敗 */
  fields: Record<string, WinLoss>;
  /** 相手のキャラクター ID ごとの勝敗 */
  opponents: Record<string, WinLoss>;
  /** 勝利スコアごとの、最も短い勝利の時間（ms） */
  fastestWins: Record<string, number>;
};

/** 1試合の結果 */
export type MatchOutcome = {
  isWin: boolean;
  fieldId: string;
  opponentId: string;
  winScore: number;
  durationMs: number;
  itemTypes: readonly ItemType[];
  /** デイリーは特殊ルールで試合の長さが変わるので、最短勝利に数えない */
  isDaily: boolean;
};

export const createPlayerRecord = (winStreak = 0): PlayerRecord => ({
  winStreak, bestStreak: winStreak, itemTypes: [], fields: {}, opponents: {}, fastestWins: {},
});

const addResult = (table: Record<string, WinLoss>, id: string, isWin: boolean): Record<string, WinLoss> => {
  const { wins, losses } = table[id] ?? { wins: 0, losses: 0 };
  return { ...table, [id]: isWin ? { wins: wins + 1, losses } : { wins, losses: losses + 1 } };
};

/** 試合の結果を戦績に加える */
export const recordOutcome = (record: PlayerRecord, outcome: MatchOutcome): PlayerRecord => {
  const { isWin, fieldId, opponentId, winScore, durationMs, itemTypes, isDaily } = outcome;
  const winStreak = isWin ? record.winStreak + 1 : 0;
  const isTimed = isWin && !isDaily && durationMs > 0;
  return {
    winStreak,
    bestStreak: Math.max(record.bestStreak, winStreak),
    // アイテムの種類は、勝敗によらず集める
    itemTypes: [...new Set([...record.itemTypes, ...itemTypes])],
    fields: addResult(record.fields, fieldId, isWin),
    opponents: addResult(record.opponents, opponentId, isWin),
    fastestWins: isTimed
      ? { ...record.fastestWins, [winScore]: Math.min(record.fastestWins[winScore] ?? Infinity, durationMs) }
      : record.fastestWins,
  };
};

/** 1度でも勝ったフィールドの ID */
export const getFieldsWon = (record: PlayerRecord): string[] =>
  Object.entries(record.fields).filter(([, { wins }]) => wins > 0).map(([id]) => id);

/** 通算の勝敗 */
export const getTotalWinLoss = (record: PlayerRecord): WinLoss =>
  Object.values(record.fields).reduce(
    (total, { wins, losses }) => ({ wins: total.wins + wins, losses: total.losses + losses }),
    { wins: 0, losses: 0 }
  );

/** 積み重ねて解除する実績の、今の進み具合（1試合で決まる実績には無い） */
export const describeAchievementProgress = (achievementId: string, record: PlayerRecord): string | undefined => {
  switch (achievementId) {
    case 'streak_3':
    case 'streak_5':
      return `今 ${record.winStreak}連勝`;
    case 'all_fields': {
      const won = getFieldsWon(record);
      return `残り: ${FIELDS.filter(f => !won.includes(f.id)).map(f => f.name).join('・')}`;
    }
    case 'item_master':
      return `残り: ${ITEMS.filter(i => !record.itemTypes.includes(i.id)).map(i => i.name).join('・')}`;
    default:
      return undefined;
  }
};
