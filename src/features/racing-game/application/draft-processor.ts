// ドラフトフロー処理

import type { Player } from '../domain/player/types';
import type { DeckState } from '../domain/card/types';
import { applyCardEffectsToPlayer } from './orchestrator-state';

/** ドラフトタイマーの初期値（秒） */
const DRAFT_TIMER = 15;

/** ドラフト処理状態 */
export interface DraftProcessorState {
  active: boolean;
  currentPlayer: number;
  triggerPlayer: number;
  selectedIndex: number;
  confirmed: boolean;
  timer: number;
  lastTick: number;
  animStart: number;
  completedLap: number;
  pendingResume: boolean;
}

/** ドラフトが始まる前の状態を生成 */
export const createIdleDraft = (): DraftProcessorState => ({
  active: false,
  currentPlayer: 0,
  triggerPlayer: 0,
  selectedIndex: 0,
  confirmed: false,
  timer: DRAFT_TIMER,
  lastTick: 0,
  animStart: 0,
  completedLap: 0,
  pendingResume: false,
});

/** ドラフトの開始 */
export const startDraft = (completedLap: number, triggerPlayer: number, now: number): DraftProcessorState => ({
  active: true,
  currentPlayer: triggerPlayer,
  triggerPlayer,
  selectedIndex: 1,
  confirmed: false,
  timer: DRAFT_TIMER,
  lastTick: now,
  animStart: now,
  completedLap,
  pendingResume: false,
});

/** ドラフトタイマーの更新 */
export const updateDraftTimer = (state: DraftProcessorState, now: number): DraftProcessorState => {
  const elapsed = (now - state.lastTick) / 1000;
  return {
    ...state,
    timer: state.timer - elapsed,
    lastTick: now,
  };
};

/** カーソル移動 */
export const moveCursor = (currentIndex: number, direction: 'left' | 'right', handSize: number): number =>
  direction === 'left'
    ? Math.max(0, currentIndex - 1)
    : Math.min(handSize - 1, currentIndex + 1);

/** 選んだカードの効果をプレイヤーに適用（triggerPlayer 以外はそのまま返す） */
export const applyDraftResults = (
  players: readonly Player[],
  decks: readonly DeckState[],
  triggerPlayer: number,
): Player[] =>
  players.map((p, i) => (i === triggerPlayer ? applyCardEffectsToPlayer(p, decks[i]) : p));
