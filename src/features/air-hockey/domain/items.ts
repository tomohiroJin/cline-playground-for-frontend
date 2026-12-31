import { GameState, ItemType, Puck, GameEffects, EffectState, EffectTarget } from './types';
import { magnitude } from '../../../shared/utils/math-utils';

/**
 * アイテムエフェクト適用結果の型
 */
export type ItemEffectResult = Partial<Pick<GameState, 'pucks' | 'effects' | 'flash'>>;

/** Split で増えるパックの上限（これまでも、分裂の3つと FEVER の2つで、同時に5つまで出ていた） */
const MAX_SPLIT_PUCKS = 5;

/** 時間で切れる効果が、まだ続いているか */
export const isEffectActive = <T extends { start: number; duration: number }>(
  effect: T | null,
  now: number
): effect is T => effect !== null && now - effect.start < effect.duration;

/** 対象のエフェクト状態を安全に取得（ally/enemy が undefined の場合はデフォルト値） */
function getEffectState(effects: GameEffects, target: EffectTarget): EffectState {
  const state = effects[target];
  return state ?? { speed: null, invisible: 0, shield: false, magnet: null, big: null };
}

/**
 * アイテムエフェクト（不変更新パターン）
 */
export const itemEffects = {
  split: (game: GameState): ItemEffectResult => {
    const room = MAX_SPLIT_PUCKS - game.pucks.length;
    if (room <= 0) return {};
    const p = game.pucks[0];
    const speed = magnitude(p.vx, p.vy) || 3;
    const angle = Math.atan2(p.vy, p.vx);
    // 軌跡の配列は動くたびに書き足すので、元のパックと共有しない
    const newPucks: Puck[] = [
      { ...p, trail: undefined, x: p.x - 20, vx: Math.cos(angle - 0.5) * speed, vy: Math.sin(angle - 0.5) * speed },
      { ...p, trail: undefined, x: p.x + 20, vx: Math.cos(angle + 0.5) * speed, vy: Math.sin(angle + 0.5) * speed },
    ];
    return { pucks: [...game.pucks, ...newPucks.slice(0, room)] };
  },
  speed: (game: GameState, target: EffectTarget, now: number): ItemEffectResult => {
    const newEffects: GameEffects = {
      ...game.effects,
      [target]: {
        ...getEffectState(game.effects, target),
        speed: { start: now, duration: 8000 },
      },
    };
    return { effects: newEffects };
  },
  invisible: (game: GameState, target: EffectTarget): ItemEffectResult => {
    const newEffects: GameEffects = {
      ...game.effects,
      [target]: {
        ...getEffectState(game.effects, target),
        invisible: 5,
      },
    };
    return { effects: newEffects };
  },
  shield: (game: GameState, target: EffectTarget): ItemEffectResult => {
    const newEffects: GameEffects = {
      ...game.effects,
      [target]: {
        ...getEffectState(game.effects, target),
        shield: true,
      },
    };
    return { effects: newEffects };
  },
  magnet: (game: GameState, target: EffectTarget, now: number): ItemEffectResult => {
    const newEffects: GameEffects = {
      ...game.effects,
      [target]: {
        ...getEffectState(game.effects, target),
        magnet: { start: now, duration: 5000 },
      },
    };
    return { effects: newEffects };
  },
  big: (game: GameState, target: EffectTarget, now: number): ItemEffectResult => {
    const newEffects: GameEffects = {
      ...game.effects,
      [target]: {
        ...getEffectState(game.effects, target),
        big: { start: now, duration: 8000, scale: 1.5 },
      },
    };
    return { effects: newEffects };
  },
};

/**
 * アイテムエフェクトを適用（不変更新パターン）
 * @returns ゲーム状態の更新部分
 */
export const applyItemEffect = (
  game: GameState,
  item: { id: ItemType },
  target: EffectTarget,
  now: number
): ItemEffectResult => {
  // 分裂できないときは、「Split!」とだけ出て何も起きない見え方にしない
  if (item.id === 'split' && game.pucks.length >= MAX_SPLIT_PUCKS) return {};

  const result: ItemEffectResult = {
    flash: { type: item.id, time: now },
  };

  const effect = itemEffects[item.id];
  if (effect) {
    let effectResult: ItemEffectResult;
    if (item.id === 'split') {
      effectResult = (effect as (g: GameState) => ItemEffectResult)(game);
    } else {
      effectResult = (effect as (g: GameState, t: EffectTarget, now: number) => ItemEffectResult)(
        game,
        target,
        now
      );
    }
    return { ...result, ...effectResult };
  }

  return result;
};
