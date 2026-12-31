/**
 * ゲーム進行状態の atom 定義
 */
import { atom } from 'jotai';
import { PuzzleScore } from '../../domain/types';
import { NextStep } from '../../domain/collection/next-step';

/** ゲームフェーズ */
export type GamePhase = 'title' | 'setup' | 'playing' | 'result';

/** ゲームフェーズ atom */
export const gamePhaseAtom = atom<GamePhase>('title');

/** 遊び方（通常 / 本日の一枚 / 鑑定チャレンジ） */
export type PuzzleMode = 'normal' | 'daily' | 'challenge';

/** 遊び方 atom */
export const puzzleModeAtom = atom<PuzzleMode>('normal');

/** 挑戦中の「本日の一枚」の出題日（YYYYMMDD） */
export const dailyDateAtom = atom<string | null>(null);

/** 初期配置のシード。null なら、やり直すたびに違う配置になる */
export const puzzleSeedAtom = atom<number | null>(null);

/** 選択画像URL */
export const selectedImageUrlAtom = atom<string | null>(null);

/** 選択画像の元サイズ */
export const selectedImageSizeAtom = atom<{ width: number; height: number } | null>(null);

/** パズルの分割数 */
export const puzzleDivisionAtom = atom<number>(4);

/** パズル開始時間（タイムスタンプ） */
export const puzzleStartTimeAtom = atom<number | null>(null);

/** 経過時間（秒） */
export const gameElapsedTimeAtom = atom<number>(0);

/** スコア */
export const gameScoreAtom = atom<PuzzleScore | null>(null);

/** 完成の後に示す目標と次の作品 */
export const nextStepAtom = atom<NextStep | null>(null);

/** ベストスコアフラグ */
export const isBestScoreAtom = atom<boolean>(false);
