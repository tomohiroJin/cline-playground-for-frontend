/**
 * KEYS & ARMS — ゲーム全体状態の型定義
 */
import type { InputState } from './input';
import type { CaveState, PrairieState, BossState } from './stage';
import type { TransitionState } from './transition';
import type { GameRecords } from '../records';

/** ゲーム画面状態 */
export type GameScreen =
  | 'title'
  | 'help'
  | 'cave'
  | 'grass'
  | 'boss'
  | 'over'
  | 'ending1'
  | 'trueEnd';

/** 遊ぶ画面（ステージ） */
export type StageScreen = Extract<GameScreen, 'cave' | 'grass' | 'boss'>;

/** ゲーム全体の状態 */
export interface GameState {
  // 画面制御
  state: GameScreen;
  loop: number;
  score: number;
  dispScore: number;
  /** ステージ別の得点（合計は score） */
  stageScores: Record<StageScreen, number>;
  hp: number;
  maxHp: number;
  tick: number;
  beatCtr: number;
  beatNum: number;
  beatPulse: number;
  noDmg: boolean;
  hurtFlash: number;
  shakeT: number;
  hitStop: number;
  hi: number;
  records: GameRecords;
  resetConfirm: number;
  earnedShields: number;
  bgmBeat: number;
  paused: boolean;
  helpPage: number;

  // 入力
  jp: InputState;
  kd: InputState;

  // トランジション
  transition: TransitionState;
  /** 一度出した要点（ページを開いている間だけ覚える） */
  shownTips: string[];

  // タイトル画面
  blink: number;
  cheatBuf: string;

  // エンディング
  e1T: number;
  teT: number;

  // ステージ状態（各ステージ init で完全初期化される）
  cav: CaveState;

  grs: PrairieState;

  bos: BossState;
}
