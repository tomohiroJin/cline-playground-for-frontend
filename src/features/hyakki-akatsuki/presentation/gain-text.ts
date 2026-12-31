/**
 * 増えた得点の理由を、盤面の札に出す短い文にする。
 */
import type { GainKind, ScoreGain } from '../domain/score';

/** 続けて見覚えた手数。盤面の札と、得点の横の両方で同じ言い方にする */
export const describeStreak = (count: number): string => `${count}手つづけて`;

const describeCount = (name: string, count: number): string => (count >= 2 ? `${name}${count}つ` : name);

const REASONS: Readonly<Record<GainKind, (count: number) => string>> = {
  new: (count) => describeCount('新しい形', count),
  known: (count) => describeCount('見覚えた形', count),
  streak: describeStreak,
  survived: () => '生き延びた',
};

/** 例: 「新しい形 +100」「3手つづけて +30」 */
export const describeGain = ({ kind, count, points }: ScoreGain): string => `${REASONS[kind](count)} +${points}`;
