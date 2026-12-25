/**
 * デイリーチャレンジシステム
 * 日付ベースのシード値で毎日異なる特殊ルールの対戦を生成する
 */
import { Difficulty } from './types';
import { FIELDS } from './config';

/** 特殊ルールの種類（効果は match-rules.ts で決める） */
export type ChallengeModifierName = 'fastPuck' | 'smallGoal' | 'manyItems' | 'bigMallet' | 'noItems';

/** チャレンジの特殊ルール修飾子 */
export type ChallengeModifier = {
  name: ChallengeModifierName;
  description: string;
};

/** デイリーチャレンジの定義 */
export type DailyChallenge = {
  date: string;
  fieldId: string;
  difficulty: Difficulty;
  winScore: number;
  modifiers: ChallengeModifier[];
  title: string;
};

/** チャレンジの結果 */
export type DailyChallengeResult = {
  date: string;
  isCleared: boolean;
  playerScore: number;
  cpuScore: number;
};

/** チャレンジのパターン定義 */
const CHALLENGE_PATTERNS: Array<{
  title: string;
  modifiers: ChallengeModifier[];
  winScore: number;
}> = [
  {
    title: 'スピードラッシュ',
    modifiers: [{ name: 'fastPuck', description: 'パックが高速' }],
    winScore: 3,
  },
  {
    title: 'タイニーゴール',
    modifiers: [{ name: 'smallGoal', description: 'ゴールが狭い' }],
    winScore: 3,
  },
  {
    title: 'アイテムフィーバー',
    modifiers: [{ name: 'manyItems', description: 'アイテム大量出現' }],
    winScore: 7,
  },
  {
    title: 'ビッグマレット',
    modifiers: [{ name: 'bigMallet', description: 'マレットが巨大' }],
    winScore: 3,
  },
  {
    title: 'サバイバル',
    modifiers: [{ name: 'noItems', description: 'アイテムなし' }],
    winScore: 7,
  },
  {
    title: 'カオスマッチ',
    modifiers: [
      { name: 'fastPuck', description: 'パックが高速' },
      { name: 'manyItems', description: 'アイテム大量出現' },
    ],
    winScore: 3,
  },
  {
    title: 'マスターチャレンジ',
    modifiers: [{ name: 'smallGoal', description: 'ゴールが狭い' }],
    winScore: 7,
  },
];

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];

/**
 * 日付からシード値を生成する
 * 同一日付では常に同じ値を返す
 */
export function generateDailySeed(date: Date): number {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  // 簡易ハッシュ: 日付の各要素を組み合わせる
  return year * 10000 + month * 100 + day;
}

/**
 * 疑似乱数生成器（シードベース）
 * 同一シードでは常に同じ系列を生成する
 */
function seededRandom(seed: number): () => number {
  // 隣り合う日付でも値がばらけるよう、種をかき混ぜてから使う
  let s = Math.imul(seed ^ (seed >>> 16), 0x85ebca6b);
  s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35);
  s = (s ^ (s >>> 16)) || 1;
  return () => {
    // xorshift32
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) / 0xFFFFFFFF);
  };
}

/** 日付文字列をフォーマットする（YYYY-MM-DD） */
function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * 指定日付のデイリーチャレンジを生成する
 * 同一日付では常に同じチャレンジを返す
 */
export function generateDailyChallenge(date: Date): DailyChallenge {
  const seed = generateDailySeed(date);
  const rand = seededRandom(seed);

  const patternIndex = Math.floor(rand() * CHALLENGE_PATTERNS.length);
  const pattern = CHALLENGE_PATTERNS[patternIndex];

  const fieldIndex = Math.floor(rand() * FIELDS.length);
  const field = FIELDS[fieldIndex];

  const diffIndex = Math.floor(rand() * DIFFICULTIES.length);
  const difficulty = DIFFICULTIES[diffIndex];

  return {
    date: formatDate(date),
    fieldId: field.id,
    difficulty,
    winScore: pattern.winScore,
    modifiers: pattern.modifiers,
    title: pattern.title,
  };
}

/** 前の日の日付（YYYY-MM-DD） */
const previousDate = (dateStr: string): string => {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
};

/** クリアの続き具合 */
export type DailyClearRecord = {
  /** 続けてクリアした日数（今日がまだなら、昨日までの日数） */
  streak: number;
  /** クリアした日の合計 */
  total: number;
};

/** クリアした日付から、連続日数と合計を数える */
export function summarizeDailyClears(clearedDates: readonly string[], today: string): DailyClearRecord {
  const cleared = new Set(clearedDates);
  let streak = 0;
  let date = cleared.has(today) ? today : previousDate(today);
  while (cleared.has(date)) {
    streak++;
    date = previousDate(date);
  }
  return { streak, total: cleared.size };
}
