/**
 * 予兆サービス
 *
 * 氷河期と大災厄では、ラン開始時に「最終ボスが恐れるタグ」が1つ告げられる。
 * そのタグの進化が足りないまま挑むと最終ボスが怒り、最大HPに比例する痛手をターンごとに増やしていく。
 * 最大HPに比例し DEF も無視するので、文明ツリーの能力値では防げず、ラン中の選び方だけが効く。
 */
import type { RunState } from '../types/game-state';
import type { SynergyTag } from '../types/evolution';
import { SYNERGY_BONUSES } from '../constants/evolution';

/** 予兆への備えの状況 */
export interface OmenStatus {
  readonly tag: SynergyTag;
  /** 取得済みの、そのタグの進化の数 */
  readonly count: number;
  readonly need: number;
  /** 不足数（0 なら怒らない） */
  readonly short: number;
}

/** 予兆のタグを1つ選ぶ */
export function rollOmen(rng: () => number): SynergyTag {
  return SYNERGY_BONUSES[Math.floor(rng() * SYNERGY_BONUSES.length)].tag;
}

/** 予兆への備えの状況を返す。予兆の無いランでは undefined */
export function omenStatus(r: RunState): OmenStatus | undefined {
  const { omen: tag, dd } = r;
  // エンドレスには最終ボスがいない
  if (!tag || !dd.omen || r.isEndless) return undefined;
  const count = r.evs.filter(e => e.tags?.includes(tag)).length;
  const need = r.maxEvo === undefined ? dd.omen.need : Math.min(dd.omen.need, Math.floor(r.maxEvo / 2));
  return { tag, count, need, short: Math.max(0, need - count) };
}

/** 怒りが1ターンごとに増える量（最大HP比）。怒らないなら 0 */
export function omenRageStep(r: RunState): number {
  return (omenStatus(r)?.short ?? 0) * (r.dd.omen?.step ?? 0);
}

/** このターンの、最終ボスの怒りによる追加ダメージ（DEF 無視。2ターン目から） */
export function omenRageDamage(r: RunState): number {
  if (r.cBT !== 'final' || !r.en?.boss) return 0;
  return Math.floor(r.mhp * omenRageStep(r) * Math.max(0, r.wTurn - 1));
}
