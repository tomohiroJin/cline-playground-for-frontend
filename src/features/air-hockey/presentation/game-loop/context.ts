/**
 * ループを始めるときに一度だけ作り、毎フレーム使い回す値
 */
import { getGoalSize, isWithinGoal } from '../../domain/comeback';
import { ITEMS } from '../../domain/config';
import {
  CONSTANTS,
  DEFAULT_CPU_MALLET_COLOR,
  DEFAULT_PLAYER_MALLET_COLOR,
  type GameConstants,
} from '../../domain/constants';
import type { ShotStyle } from '../../domain/physics';
import {
  AI_BEHAVIOR_PRESETS,
  buildAllyAiConfig,
  buildFreeBattleAiConfig,
  type AiBehaviorConfig,
} from '../../domain/story-balance';
import type { EffectTarget, HitStopState, SoundSystem } from '../../domain/types';
import type { MatchItem } from '../../domain/unlock';
import { isItemHintSeen } from '../../infrastructure/storage/item-hint-storage';
import type { GameLoopCallbacks, GameLoopConfig, GameLoopRefs } from './types';

/** ゴール直後のスローモーションの長さ（ゴール演出の時間の中で、最初に挟む） */
const GOAL_SLOW_MOTION_MS = 400;

/** 物の受け取り方の一言を出しておく長さ（60フレームで1秒） */
export const ITEM_HINT_FRAMES = 180;

/** CPU が動かすマレットの AI 設定（人が動かすマレットには無い） */
type AiConfigs = Partial<Record<EffectTarget, AiBehaviorConfig>>;

export type GameLoopContext = {
  readonly config: GameLoopConfig;
  readonly refs: GameLoopRefs;
  readonly callbacks: GameLoopCallbacks;
  readonly showHelp: boolean;
  readonly consts: GameConstants;
  readonly sound: SoundSystem;
  readonly itemPool: readonly MatchItem[];
  readonly is2PMode: boolean;
  readonly is2v2Mode: boolean;
  readonly aiConfigs: AiConfigs;
  /** CPU が動かすマレットの打ち方の癖 */
  readonly shotStyles: Partial<Record<EffectTarget, ShotStyle>>;
  readonly playerColor: string;
  readonly cpuColor: string;
  readonly goalSlowMotionMs: number;
  /** 破片の数と上限（2v2 では描画の負荷を抑えるため半分にする） */
  readonly particles: { obstacle: number; shield: number; goal: number; limit: number; feverLimit: number };
  /** アイテム用: カムバックの補正をかけない、元の幅のゴールに入っているか */
  readonly isInBaseGoal: (x: number) => boolean;
  /** 今の点差でのゴールの幅（パックの判定と描画で同じ値を使う） */
  readonly goalSizeOf: (side: 'player' | 'cpu') => number;
  /** パック用: 今の点差での幅のゴールに入っているか（壁の跳ね返りと得点の判定で同じ幅を使う） */
  readonly isInGoal: Readonly<Record<'player' | 'cpu', (x: number) => boolean>>;
  /** 止まったパックを見つけるための、パックごとの低速フレーム数（ループを作り直しても引き継ぐ） */
  readonly puckStuckCounters: number[];
  readonly hitStop: HitStopState;
  /** 物の受け取り方の一言の残りフレーム数（初回だけ。自陣へ来た物がある間に減る） */
  itemHintFrames: number;
  /** 最後に鳴らしたカウントダウンの数字 */
  lastCountdownSound: number;
  /** 決着してから結果画面へ進むまでのタイマー */
  resultTimerId: ReturnType<typeof setTimeout> | null;
};

export type GameLoopContextParams = Pick<GameLoopContext, 'config' | 'refs' | 'callbacks' | 'showHelp' | 'puckStuckCounters'>;

const createAiConfigs = (config: GameLoopConfig): AiConfigs => {
  const { gameMode, difficulty, allyCharacterId, enemyCharacter1Id, enemyCharacter2Id } = config;
  if (gameMode === '2p-local') return {};
  if (gameMode !== '2v2-local') return { cpu: config.aiConfig ?? AI_BEHAVIOR_PRESETS[difficulty] };

  const cpu = config.aiConfig
    ?? (enemyCharacter1Id ? buildFreeBattleAiConfig(difficulty, enemyCharacter1Id) : AI_BEHAVIOR_PRESETS[difficulty]);
  return {
    cpu: config.enemy1ControlType === 'human' ? undefined : cpu,
    ally: config.allyControlType === 'human'
      ? undefined
      : allyCharacterId ? buildAllyAiConfig(difficulty, allyCharacterId) : cpu,
    enemy: config.enemy2ControlType === 'human'
      ? undefined
      : enemyCharacter2Id ? buildFreeBattleAiConfig(difficulty, enemyCharacter2Id) : cpu,
  };
};

const toShotStyle = (config: AiBehaviorConfig | undefined, forwardY: 1 | -1): ShotStyle | undefined =>
  config?.playStyle && { bias: config.playStyle.deflectionBias, forwardY };

export const createGameLoopContext = (params: GameLoopContextParams): GameLoopContext => {
  const { config, refs } = params;
  const consts = config.constants ?? CONSTANTS;
  const is2v2Mode = config.gameMode === '2v2-local';
  const particleScale = is2v2Mode ? 0.5 : 1;
  const particleLimit = is2v2Mode ? 80 : 160;
  const { goalSize } = config.field;
  const aiConfigs = createAiConfigs(config);
  const goalSizeOf = (side: 'player' | 'cpu') => getGoalSize(goalSize, side, refs.scoreRef.current, consts);

  return {
    ...params,
    consts,
    sound: config.getSound(),
    itemPool: config.itemPool ?? ITEMS,
    is2PMode: config.gameMode === '2p-local',
    is2v2Mode,
    aiConfigs,
    shotStyles: {
      cpu: toShotStyle(aiConfigs.cpu, 1),
      enemy: toShotStyle(aiConfigs.enemy, 1),
      ally: toShotStyle(aiConfigs.ally, -1),
    },
    playerColor: config.playerMalletColor ?? DEFAULT_PLAYER_MALLET_COLOR,
    cpuColor: config.cpuMalletColor ?? DEFAULT_CPU_MALLET_COLOR,
    goalSlowMotionMs: config.reducedMotion ? 0 : GOAL_SLOW_MOTION_MS,
    particles: {
      obstacle: Math.round(12 * particleScale),
      shield: Math.round(8 * particleScale),
      goal: Math.round(20 * particleScale),
      limit: particleLimit,
      feverLimit: Math.round(particleLimit * 1.5),
    },
    isInBaseGoal: x => isWithinGoal(x, goalSize, consts),
    goalSizeOf,
    isInGoal: {
      player: x => isWithinGoal(x, goalSizeOf('player'), consts),
      cpu: x => isWithinGoal(x, goalSizeOf('cpu'), consts),
    },
    hitStop: {
      active: false,
      framesRemaining: 0,
      impactX: 0,
      impactY: 0,
      shockwaveRadius: 0,
      shockwaveMaxRadius: 80,
    },
    itemHintFrames: isItemHintSeen() ? 0 : ITEM_HINT_FRAMES,
    lastCountdownSound: -1,
    resultTimerId: null,
  };
};
