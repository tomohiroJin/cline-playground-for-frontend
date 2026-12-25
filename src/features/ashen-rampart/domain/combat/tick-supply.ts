/**
 * 時間で進む補給（魔力炉のマナ・燠火のクールダウン・ドロー）
 */
import { getCardDefinition } from '../cards/card-pool';
import { drawOne } from '../cards/deck';
import type { DeckState } from '../cards/deck';
import { DRAW_INTERVAL_TICKS } from './combat-state';
import type { PlacedEmber, PlacedReactor, TickEvent } from './combat-state';

/**
 * 魔力炉のマナ生成
 *
 * 操作適用の直後に処理する（設計書の tick 順序どおり）。生成できたら
 * イベントを積み、間隔をリセットする。まだなら残り tick を1減らすだけ。
 */
export const runReactors = (
  reactors: readonly PlacedReactor[],
  mana: number,
  events: TickEvent[]
): { reactors: PlacedReactor[]; mana: number } => {
  let nextMana = mana;
  const next = reactors.map((r) => {
    const remaining = r.ticksToMana - 1;
    if (remaining > 0) return { ...r, ticksToMana: remaining };
    const spec = getCardDefinition(r.cardId).reactor;
    nextMana += spec?.manaPerTick ?? 1;
    events.push({ kind: 'mana', amount: 1 });
    return { ...r, ticksToMana: spec?.intervalTicks ?? remaining };
  });
  return { reactors: next, mana: nextMana };
};

/**
 * 燠火のクールダウンを毎 tick 1 減らす（0 で止める）
 *
 * 今 tick に配置・再点火したもの（freshEmberIndices）はまだ経過していないため
 * 減らさない。マナ生成の直後、ドローより前に処理して他段階との依存はない。
 */
export const decayEmbers = (
  embers: readonly PlacedEmber[],
  freshEmberIndices: ReadonlySet<number>
): PlacedEmber[] =>
  embers.map((e, i) =>
    freshEmberIndices.has(i) ? e : { ...e, cooldownLeft: Math.max(0, e.cooldownLeft - 1) }
  );

/**
 * 手札のドロー
 *
 * マナ生成・燠火のクールダウン処理の後、出現より前に行う（tick 順序どおり）。
 * 間隔に達していなければ残り tick を減らすだけで何もしない。
 */
export const runDraw = (
  deck: DeckState,
  ticksToDraw: number,
  events: TickEvent[]
): { deck: DeckState; ticksToDraw: number } => {
  let remaining = ticksToDraw - 1;
  if (remaining > 0) return { deck, ticksToDraw: remaining };
  remaining = DRAW_INTERVAL_TICKS;
  const outcome = drawOne(deck);
  if (outcome.drawn !== undefined) {
    events.push(
      outcome.overflowed
        ? { kind: 'overflow', cardId: outcome.drawn, origin: 'draw' }
        : { kind: 'draw', cardId: outcome.drawn }
    );
  }
  return { deck: outcome.deck, ticksToDraw: remaining };
};
