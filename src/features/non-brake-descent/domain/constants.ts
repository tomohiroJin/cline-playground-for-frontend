export const GAME_STATE = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  PLAY: 'play',
  PAUSED: 'paused',
  DYING: 'dying',
  OVER: 'over',
  CLEAR: 'clear',
} as const;

export const OBSTACLE_TYPE = {
  HOLE_S: 'holeS',
  HOLE_L: 'holeL',
  ROCK: 'rock',
  ENEMY: 'enemy',
  ENEMY_V: 'enemyV',
  SCORE: 'score',
  REVERSE: 'reverse',
  FORCE_JUMP: 'forceJ',
  TAKEN: 'taken',
  DEAD: 'dead',
} as const;

export const RAMP_TYPE = {
  NORMAL: 'normal',
  STEEP: 'steep',
  GENTLE: 'gentle',
  V_SHAPE: 'vshape',
} as const;

export const SPEED_RANK = {
  LOW: 0,
  MID: 1,
  HIGH: 2,
} as const;

export const EFFECT_TYPE = {
  REVERSE: 'reverse',
  FORCE_JUMP: 'forceJ',
} as const;

export const RAMP_COLORS = [
  { base: ['#4466aa', '#223366'], stroke: '#6688cc', bg: '#1a2244' },
  { base: ['#aa6644', '#663322'], stroke: '#cc8866', bg: '#2a1a11' },
  { base: ['#44aa66', '#226633'], stroke: '#66cc88', bg: '#112a1a' },
  { base: ['#aa44aa', '#662266'], stroke: '#cc66cc', bg: '#2a112a' },
  { base: ['#aaaa44', '#666622'], stroke: '#cccc66', bg: '#2a2a11' },
  { base: ['#44aaaa', '#226666'], stroke: '#66cccc', bg: '#112a2a' },
] as const;

/** S は、HIGH に踏み込みながら 100 本のうち約 2/3 を下りた得点。MID に留まると、ゴールしても届かない */
export const RANKS = [
  { rank: 'S', minScore: 65000, color: '#ffdd00', message: 'PERFECT!' },
  { rank: 'A', minScore: 40000, color: '#44ffaa', message: 'EXCELLENT!' },
  { rank: 'B', minScore: 20000, color: '#44aaff', message: 'GREAT!' },
  { rank: 'C', minScore: 6500, color: '#aaaaaa', message: 'GOOD' },
  { rank: 'D', minScore: 0, color: '#aa6666', message: 'TRY AGAIN' },
] as const;
