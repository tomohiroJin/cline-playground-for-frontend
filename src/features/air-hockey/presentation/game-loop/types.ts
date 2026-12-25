/**
 * ゲームループに渡す値の型
 */
import type React from 'react';
import type { GameConstants } from '../../domain/constants';
import type { KeyboardState } from '../../domain/keyboard';
import type { AiBehaviorConfig } from '../../domain/story-balance';
import type {
  CharacterReaction,
  Difficulty,
  FieldConfig,
  GamepadToast,
  GamePhase,
  GameState,
  MatchStats,
  ShakeState,
  SoundSystem,
} from '../../domain/types';
import type { MatchItem } from '../../domain/unlock';

/** ゲーム設定グループ */
export type GameLoopConfig = {
  difficulty: Difficulty;
  field: FieldConfig;
  /** 試合ごとの定数（ステージの調整・デイリーの特殊ルール）。省略時は標準の定数 */
  constants?: GameConstants;
  winScore: number;
  getSound: () => SoundSystem;
  bgmEnabled: boolean;
  gameMode?: 'free' | 'story' | '2p-local' | '2v2-local';
  /** ステージ固有の AI 設定（指定時は difficulty プリセットより優先） */
  aiConfig?: AiBehaviorConfig;
  /** プレイヤーマレットの色（2P 対戦時にキャラカラーを反映） */
  playerMalletColor?: string;
  /** CPU/2P マレットの色（2P 対戦時にキャラカラーを反映） */
  cpuMalletColor?: string;
  /** 画面の下・上のキャラのセリフ（両方そろったときだけ吹き出しを出す） */
  playerReaction?: CharacterReaction;
  cpuReaction?: CharacterReaction;
  /** 試合に出すアイテム（省略時は全種類） */
  itemPool?: readonly MatchItem[];
  /** P2 の操作タイプ（2v2 時のみ使用） */
  allyControlType?: 'cpu' | 'human';
  /** 2v2 キャラ ID（キャラ別 AI プロファイル用） */
  allyCharacterId?: string;
  enemyCharacter1Id?: string;
  enemyCharacter2Id?: string;
  /** P3/P4 の操作タイプ（2v2 + Gamepad 時のみ使用） */
  enemy1ControlType?: 'cpu' | 'human';
  enemy2ControlType?: 'cpu' | 'human';
  /** reduced-motion 有効時は打撃時の shake / hitStop / 振動を抑制する（サウンドは残す） */
  reducedMotion?: boolean;
};

/** Ref グループ（ゲームループが参照・更新する ref） */
export type GameLoopRefs = {
  gameRef: React.RefObject<GameState | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  lastInputRef: React.MutableRefObject<number>;
  scoreRef: React.MutableRefObject<{ p: number; c: number }>;
  phaseRef: React.MutableRefObject<GamePhase>;
  countdownStartRef: React.MutableRefObject<number>;
  shakeRef: React.MutableRefObject<ShakeState | null>;
  statsRef: React.MutableRefObject<MatchStats>;
  matchStartRef: React.MutableRefObject<number>;
  keysRef?: React.MutableRefObject<KeyboardState>;
  /** マウス/タッチ入力の目標位置 Ref（フレーム同期用） */
  playerTargetRef?: React.MutableRefObject<import('../hooks/use-input').PlayerTargetPosition>;
  player2KeysRef?: React.MutableRefObject<KeyboardState>;
  /** マルチタッチ状態の Ref（2P タッチ入力用） */
  multiTouchRef?: React.RefObject<import('../../domain/multi-touch').MultiTouchState>;
  /** ゲームパッドトースト Ref（ゲームループ再構築を防ぐため Ref 経由） */
  gamepadToastRef?: React.MutableRefObject<GamepadToast | undefined>;
};

/** React state 更新コールバックグループ */
export type GameLoopCallbacks = {
  setScores: (s: { p: number; c: number }) => void;
  setWinner: (w: string | null) => void;
  setScreen: (s: 'menu' | 'game' | 'result') => void;
  setShowHelp: (v: boolean) => void;
};

/** useGameLoop のパラメータ（5 フィールド） */
export type UseGameLoopParams = {
  screen: string;
  showHelp: boolean;
  config: GameLoopConfig;
  refs: GameLoopRefs;
  callbacks: GameLoopCallbacks;
};
