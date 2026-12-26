// デッキ管理ロジック（純粋関数・副作用なし）

import type { Card, CardEffect, CardRarity, DeckState } from './types';
import { ALL_CARDS } from './card-catalog';
import { evaluateCard, type DraftSituation } from './card-evaluation';
import { assertPositive } from '../shared/assertions';
import type { RandomFn } from '../shared/random';

/** プールの最小サイズ（これ未満になったら全カードで再生成） */
const MIN_POOL_SIZE = 3;

/** レアリティごとのドロー確率 */
const RARITY_PROB: Record<CardRarity, number> = {
  R: 0.6,
  SR: 0.3,
  SSR: 0.1,
};

/** Fisher-Yates シャッフル */
const shuffle = <T,>(random: RandomFn, arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** デッキの生成 */
export const createDeck = (random: RandomFn): DeckState => ({
  pool: shuffle(random, [...ALL_CARDS]),
  hand: [],
  active: [],
  history: [],
});

/** カードのドロー（確率ベース） */
export const drawCards = (random: RandomFn, deck: DeckState, count: number): DeckState => {
  // 事前条件
  assertPositive(count, 'count');

  const pool = deck.pool.length >= count ? [...deck.pool] : shuffle(random, [...ALL_CARDS]);

  const hand: Card[] = [];
  for (let i = 0; i < count; i++) {
    const roll = random();
    let targetRarity: CardRarity;
    if (roll < RARITY_PROB.SSR) {
      targetRarity = 'SSR';
    } else if (roll < RARITY_PROB.SSR + RARITY_PROB.SR) {
      targetRarity = 'SR';
    } else {
      targetRarity = 'R';
    }

    const idx = pool.findIndex(c => c.rarity === targetRarity);
    if (idx >= 0) {
      hand.push(pool[idx]);
      pool.splice(idx, 1);
    } else if (pool.length > 0) {
      hand.push(pool[0]);
      pool.splice(0, 1);
    }
  }

  return { ...deck, pool, hand };
};

/** カードの選択 */
export const selectCard = (random: RandomFn, deck: DeckState, cardId: string): DeckState => {
  const selected = deck.hand.find(c => c.id === cardId);
  if (!selected) return deck;

  // 残り手札はプールに戻す
  const remaining = deck.hand.filter(c => c.id !== cardId);
  const newPool = [...deck.pool, ...remaining];
  const pool = newPool.length < MIN_POOL_SIZE ? shuffle(random, [...ALL_CARDS]) : newPool;

  // ワイルドカード処理
  let effects: CardEffect[];
  if (selected.effect.specialType === 'wildcard') {
    const others = ALL_CARDS.filter(c => c.id !== 'SPC_03');
    const candidates = [...others];
    const picked: Card[] = [];
    for (let i = 0; i < 2 && candidates.length > 0; i++) {
      const idx = Math.floor(random() * candidates.length);
      picked.push(candidates[idx]);
      candidates.splice(idx, 1);
    }
    effects = [...deck.active, ...picked.map(c => c.effect)];
  } else {
    effects = [...deck.active, selected.effect];
  }

  return {
    pool,
    hand: [],
    active: effects,
    history: [...deck.history, selected],
  };
};

/** CPU によるカード自動選択。腕前（0〜1）の確率で、いまの状況で最も速くなるカードを選び、外れたら適当に選ぶ */
export const cpuSelectCard = (
  random: RandomFn, deck: DeckState, skill: number, situation: DraftSituation,
): DeckState => {
  if (deck.hand.length === 0) return deck;

  const sorted = [...deck.hand].sort((a, b) => evaluateCard(b, situation) - evaluateCard(a, situation));

  const idx = random() < skill ? 0 : Math.floor(random() * sorted.length);
  return selectCard(random, deck, sorted[idx].id);
};

/** ラップ終了時の効果解除 */
export const clearActiveEffects = (deck: DeckState): DeckState => ({
  ...deck,
  active: [],
});
