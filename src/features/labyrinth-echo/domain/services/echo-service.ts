/**
 * 迷宮の残響 - EchoService（残響進行サービス）
 *
 * 残響深度・断片解禁・先人進捗・真相レイヤー導出の純粋関数群。外部依存なし。
 */
import { ECHO_FRAGMENTS } from '../constants/echo-fragment-defs';
import { TRUTH_LAYERS } from '../constants/truth-defs';
import type { TruthLayer } from '../constants/truth-defs';
import type { EchoFragment } from '../models/echo';

/** 残響深度の上限（Phase 5 で拡張） */
export const ECHO_DEPTH_MAX = 6;

/** 残響深度を +1 する（上限でクランプ） */
export const incrementEchoDepth = (d: number): number =>
  Math.min((d ?? 0) + 1, ECHO_DEPTH_MAX);

/** 断片が現在の深度で解禁可能か */
export const isFragmentUnlockable = (f: EchoFragment, echoDepth: number): boolean =>
  f.depthGate <= echoDepth;

/** 収集を始めていない先人の順位（どの先人の残り数よりも大きい値） */
const NOT_STARTED = Number.MAX_SAFE_INTEGER;

/** 先人を集め終えるまでの残り数。まだ1片も無い先人は後回しにする */
const remainingOf = (predId: string, collected: readonly string[]): number => {
  const p = predecessorProgress(predId, collected);
  return p.collected === 0 ? NOT_STARTED : p.total - p.collected;
};

/**
 * 生還で渡す断片を選ぶ。
 * 解禁済み（depthGate<=echoDepth）かつ未収集の断片から、集め終わりに近い先人の続きを優先する。
 * 継承は先人ごとに集め終えると解禁されるため、広く薄く渡すと最初の継承が遠くなる。なければ null。
 */
export const selectSafetyNetFragment = (
  echoDepth: number,
  collected: readonly string[],
): EchoFragment | null => {
  const candidates = ECHO_FRAGMENTS
    .filter(f => isFragmentUnlockable(f, echoDepth) && !collected.includes(f.id))
    .sort((a, b) => remainingOf(a.predecessorId, collected) - remainingOf(b.predecessorId, collected)
      || a.order - b.order || a.depthGate - b.depthGate);
  return candidates[0] ?? null;
};

/** 先人の断片を order 昇順で返す */
export const predecessorFragments = (predId: string): EchoFragment[] =>
  ECHO_FRAGMENTS.filter(f => f.predecessorId === predId).sort((a, b) => a.order - b.order);

/** 先人の収集進捗（収集数/総数） */
export const predecessorProgress = (
  predId: string,
  collected: readonly string[],
): { collected: number; total: number } => {
  const all = predecessorFragments(predId);
  return { collected: all.filter(f => collected.includes(f.id)).length, total: all.length };
};

/** 先人を1片でも発見済みか */
export const isPredecessorDiscovered = (predId: string, collected: readonly string[]): boolean =>
  predecessorFragments(predId).some(f => collected.includes(f.id));

/** 先人の断片を全て収集済みか */
export const isPredecessorComplete = (predId: string, collected: readonly string[]): boolean => {
  const p = predecessorProgress(predId, collected);
  return p.total > 0 && p.collected === p.total;
};

/** echoDepth で開示済みの真相レイヤーを返す */
export const unlockedTruthLayers = (echoDepth: number): TruthLayer[] =>
  TRUTH_LAYERS.filter(t => t.depthGate <= echoDepth);
