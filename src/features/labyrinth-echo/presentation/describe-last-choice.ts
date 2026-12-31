/**
 * 迷宮の残響 - 最後の選択の振り返り
 *
 * 失敗の画面で「どの選択で何を失ったか」を1行にする。
 */
import type { LogEntry } from '../domain/models/game-state';

interface StatChange {
  readonly hp: number;
  readonly mn: number;
}

/** 0 でない増減だけを「体力 −3」の形にする */
const formatChanges = ({ hp, mn }: StatChange): string[] =>
  ([['体力', hp], ['精神', mn]] as const)
    .filter(([, value]) => value !== 0)
    .map(([label, value]) => `${label} ${value > 0 ? '+' : '−'}${Math.abs(value)}`);

/** 最後の選択と、その増減。まだ何も選んでいなければ undefined */
export const describeLastChoice = (
  last: LogEntry | undefined,
  drain: StatChange | null,
): { readonly choice: string; readonly effect: string } | undefined => {
  if (!last) return undefined;
  const drained = drain ? formatChanges(drain) : [];
  const parts = [...formatChanges(last), ...(drained.length > 0 ? [`侵蝕（${drained.join(' ')}）`] : [])];
  return { choice: last.ch, effect: parts.length > 0 ? parts.join('・') : '体力・精神の変化なし' };
};
