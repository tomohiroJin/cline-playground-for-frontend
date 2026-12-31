/** 0以上1未満の値を返す乱数の関数（呼ぶ側が渡す） */
export type RandomFn = () => number;

import { EFFECT_TYPE, GAME_STATE, OBSTACLE_TYPE, RAMP_TYPE, RANKS, SPEED_RANK } from './constants';

export type GameStateValue = (typeof GAME_STATE)[keyof typeof GAME_STATE];
export type ObstacleTypeValue = (typeof OBSTACLE_TYPE)[keyof typeof OBSTACLE_TYPE];
export type RampTypeValue = (typeof RAMP_TYPE)[keyof typeof RAMP_TYPE];
export type SpeedRankValue = (typeof SPEED_RANK)[keyof typeof SPEED_RANK];
export type EffectTypeValue = (typeof EFFECT_TYPE)[keyof typeof EFFECT_TYPE];
export type RampDirection = 1 | -1;

export type RankConfig = (typeof RANKS)[number];

export type Player = {
  x: number;
  y: number;
  ramp: number;
  vx: number;
  vy: number;
  jumping: boolean;
  jumpCD: number;
  /** 押したジャンプを覚えておく残りフレーム数 */
  jumpBuffer: number;
  onGround: boolean;
};

export type Obstacle = {
  t: ObstacleTypeValue;
  pos: number;
  passed: boolean;
  phase?: number;
  moveDir?: number;
  walkPos?: number;
  vSpeed?: number;
};

export type Ramp = {
  dir: RampDirection;
  obs: Obstacle[];
  type: RampTypeValue;
  isGoal: boolean;
};

export type Particle = {
  x: number;
  y: number;
  color: string;
  vx: number;
  vy: number;
  life: number;
};

export type ScorePopup = {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  vy: number;
};

export type NearMissEffect = {
  x: number;
  y: number;
  life: number;
  scale: number;
};

export type Cloud = {
  x: number;
  y: number;
  size: number;
  speed: number;
  opacity: number;
};

export type Building = {
  x: number;
  width: number;
  height: number;
  windows: number;
  color: string;
  windowLit: boolean[][];
};

export type DeathType = 'fall' | 'rock' | 'enemy';

export type DeathState = {
  type: DeathType;
  frame: number;
  fast: boolean;
};

export type ClearAnim = {
  phase: 0 | 1 | 2;
  frame: number;
};

export type EffectState = {
  type?: EffectTypeValue;
  timer: number;
};

export type InputState = {
  left: boolean;
  right: boolean;
  accel: boolean;
  jump: boolean;
  /** このフレームに新しくジャンプを押したか（押しっぱなしは含まない） */
  jumpPressed: boolean;
};

export type CollisionCheckResult = {
  ground: boolean;
  air: boolean;
  hit: boolean;
  nearMiss: boolean;
  dist: number;
};

export type RampGeometry = {
  lx: number;
  rx: number;
  ty: number;
  by: number;
  midY?: number;
};

export type TouchKeys = {
  left: boolean;
  right: boolean;
  accel: boolean;
  jump: boolean;
};

export type ScoreCalc = {
  base: number;
  bonus: number;
};
