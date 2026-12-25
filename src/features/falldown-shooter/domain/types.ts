// 落ち物シューティング 型定義

export type PowerType = 'triple' | 'pierce' | 'bomb' | 'slow' | 'downshot';
export type SkillType = 'laser' | 'blast' | 'clear';
export type GameStatus = 'idle' | 'playing' | 'paused' | 'clear' | 'over' | 'ending';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type OscillatorType = 'sine' | 'square' | 'sawtooth' | 'triangle';

export interface TimingConfig {
  base: number;
  min: number;
  decay: number;
  stageMult: number;
}

export interface Config {
  grid: { width: number; height: number; cellSize: number };
  timing: {
    spawn: TimingConfig;
    fall: TimingConfig;
    bullet: { speed: number; cooldown: number };
  };
  score: { block: number; line: number };
  stages: number[];
  powerUp: {
    chance: number;
    duration: Record<string, number>;
  };
  skill: { chargeRate: number; maxCharge: number };
  dangerLine: number;
  demo: { idleTimeout: number; slideInterval: number };
  spawn: { safeZone: number; maxAttempts: number };
}

export interface PowerTypeInfo {
  color: string;
  icon: string;
  name: string;
  desc: string;
}

export interface SkillInfo {
  icon: string;
  name: string;
  desc: string;
  color: string;
  key: string;
}

export interface Cell {
  x: number;
  y: number;
}

export interface BlockData {
  id: string;
  x: number;
  y: number;
  shape: number[][];
  color: string;
  power: PowerType | null;
}

export interface BulletData {
  id: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  pierce: boolean;
}

export interface GameState {
  grid: (string | null)[][];
  blocks: BlockData[];
  bullets: BulletData[];
  score: number;
  /** このステージで、壊したマスから入った点（難易度倍率を掛ける前） */
  cellPoints: number;
  stage: number;
  lines: number;
  linesNeeded: number;
  playerY: number;
  time: number;
}

export interface ExplosionData {
  id: string;
  x: number;
  y: number;
}

export interface ParticleData {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

export interface Powers {
  triple: boolean;
  pierce: boolean;
  slow: boolean;
  downshot: boolean;
}

/** パワーアップごとの残り時間（ms） */
export type PowerTimes = Record<keyof Powers, number>;

export interface CollisionTarget {
  type: 'grid' | 'block';
  blockId?: string;
  x: number;
  y: number;
  power?: PowerType | null;
}

/** 撃ち落とされた、落下中のブロックのマス */
export interface KnockedCell extends Cell {
  color: string;
}

/** 撃ち落とされたマスの動き。(x, y) から (toX, toY) へ落ちる */
export interface CellDrop extends KnockedCell {
  toX: number;
  toY: number;
}

/** ライン成立の結果。実際に入る点は Math.round(baseScore * bonusMultiplier) */
export interface LineSettlement {
  changes: Pick<GameState, 'grid' | 'playerY' | 'score' | 'lines'>;
  baseScore: number;
  bonusMultiplier: number;
  outcome: GameStatus;
}

export interface BulletProcessResult {
  bullets: BulletData[];
  blocks: BlockData[];
  grid: (string | null)[][];
  score: number;
  hitCount: number;
  pendingBombs: { x: number; y: number }[];
  knocked: KnockedCell[];
}

export interface ComboState {
  count: number;
  multiplier: number;
  isActive: boolean;
  skillBonus: number;
  displayText: string;
}

export interface ComboMultiplierEntry {
  minCombo: number;
  multiplier: number;
}

export interface ComboConfig {
  windowMs: number;
  maxMultiplier: number;
  skillBonusInterval: number;
  skillBonusAmount: number;
  multiplierTable: ComboMultiplierEntry[];
}

export interface DemoSlide {
  title: string;
  content: string[];
}

/** 0以上1未満の乱数を返す関数 */
export type RandomFn = () => number;

/** 押し続けるとくり返す操作 */
export type HoldAction = 'left' | 'right' | 'fire';

export interface KeyboardHandlers {
  left: () => void;
  right: () => void;
  fire: () => void;
  skill1: () => void;
  skill2: () => void;
  skill3: () => void;
  pause?: () => void;
}

export interface DifficultyConfig {
  label: string;
  color: string;
  spawnMultiplier: number;
  fallMultiplier: number;
  scoreMultiplier: number;
  powerUpChance: number;
  skillChargeMultiplier: number;
}
