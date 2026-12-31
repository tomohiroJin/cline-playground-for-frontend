// 落ち物シューティング 定数定義

import type { Config, KeyboardHandlers, PowerType, PowerTypeInfo, SkillType, SkillInfo, DemoSlide, ComboConfig, RunStats, StageRule } from './types';

/** 画面と共有文に出すゲーム名。一覧（manifest）の題名と同じにする */
export const GAME_TITLE = 'Falldown Shooter';

export const CONFIG: Config = {
  grid: { width: 12, height: 18, cellSize: 30 },
  timing: {
    spawn: { base: 2500, min: 800, decay: 30, stageMult: 200 },
    fall: { base: 450, min: 150, decay: 5, stageMult: 30 },
    bullet: { speed: 30, cooldown: 180 },
  },
  score: { block: 10, line: 100 },
  stages: [1, 2, 4, 8],
  // 全ステージのクリア後。1ステージごとに必要ラインが増え、ブロックの出る間隔が縮む
  endless: { linesStep: 2, maxLines: 16, spawnScaleStep: 0.06, minSpawnScale: 0.5 },
  powerUp: {
    chance: 0.15,
    duration: { triple: 8000, pierce: 6000, slow: 5000, downshot: 7000 },
  },
  skill: { chargeRate: 800, maxCharge: 100 },
  dangerLine: 2,
  demo: { idleTimeout: 8000, slideInterval: 5000 },
  spawn: { safeZone: 4, maxAttempts: 20 },
};

export const BLOCK_COLORS: string[] = [
  '#FF6B6B',
  '#4ECDC4',
  '#45B7D1',
  '#96CEB4',
  '#FFEAA7',
  '#DDA0DD',
];

/** 始まりの盤面に置くマスの色 */
export const STAGE_LAYOUT_COLOR = '#6b7280';

const VALLEY = ['##........##', '###......###', '####....####'];
const MOUNTAIN = ['....####....', '...######...', '..########..'];
const PILLARS = ['.##..##..##.', '.##..##..##.', '.##..##..##.'];

/** ステージ1〜4の性質 */
export const STAGE_RULES: readonly StageRule[] = [
  { name: '空の盤面', layout: [], hardChance: 0 },
  { name: '谷: 真ん中の低い所を埋めよう', layout: VALLEY, hardChance: 0 },
  { name: '硬いブロック: 2発当てると落ちる', layout: [], hardChance: 0.3 },
  { name: '山と硬いブロック', layout: MOUNTAIN, hardChance: 0.2 },
];

/** エンドレスの性質。この順に繰り返す */
export const ENDLESS_RULES: readonly StageRule[] = [
  { name: '柱: 細い溝を埋めよう', layout: PILLARS, hardChance: 0.2 },
  { name: '谷と硬いブロック', layout: VALLEY, hardChance: 0.3 },
  { name: '硬いブロックだらけ', layout: [], hardChance: 0.5 },
  { name: '山と硬いブロック', layout: MOUNTAIN, hardChance: 0.3 },
];

export const EMPTY_STATS: RunStats = { lines: 0, shotCells: 0, maxCombo: 0, seconds: 0 };

export const BLOCK_SHAPES: number[][][] = [
  [[1, 1]],
  [[1], [1]],
  [
    [1, 1],
    [1, 1],
  ],
  [[1, 1, 1]],
  [[1], [1], [1]],
  [
    [1, 1],
    [0, 1],
  ],
  [
    [1, 0],
    [1, 1],
  ],
];

/** 操作ごとのキー。keys は KeyboardEvent.key の値、label は画面と README での表記 */
export const KEY_BINDINGS = {
  left: { keys: ['ArrowLeft'], label: '←' },
  right: { keys: ['ArrowRight'], label: '→' },
  fire: { keys: [' ', 'ArrowUp'], label: 'Space / ↑' },
  skill1: { keys: ['1'], label: '1' },
  skill2: { keys: ['2'], label: '2' },
  skill3: { keys: ['3'], label: '3' },
  pause: { keys: ['Escape', 'p', 'P'], label: 'Esc / P' },
} as const satisfies Record<keyof KeyboardHandlers, { keys: readonly string[]; label: string }>;

/** 操作の一覧。スタート画面と遊び方で共用する */
export const CONTROL_HELP = [
  { action: '移動', label: `${KEY_BINDINGS.left.label} ${KEY_BINDINGS.right.label}`, note: '長押しで連続' },
  { action: '射撃', label: KEY_BINDINGS.fire.label, note: '長押しで連射' },
  {
    action: 'スキル',
    label: [KEY_BINDINGS.skill1, KEY_BINDINGS.skill2, KEY_BINDINGS.skill3].map(k => k.label).join(' / '),
    note: 'ゲージ100%で',
  },
  { action: 'ポーズ', label: KEY_BINDINGS.pause.label, note: '' },
] as const;

/** 押し続けたときのくり返し（ms） */
export const HOLD_INPUT = { tick: 20, moveDelay: 200, moveRepeat: 60 } as const;

/** 残り時間を減らす刻み（ms） */
export const COUNTDOWN_TICK = 100;

/** ✨ で消す最下段の空きがこの数以内なら、1ライン分として数える */
export const SWEEP_LINE_GAPS = 4;

export const POWER_TYPES: Record<PowerType, PowerTypeInfo> = {
  triple: { color: '#FF69B4', icon: '🔱', name: '3-Way Shot', desc: '3方向に弾を発射' },
  pierce: { color: '#00FF00', icon: '🔫', name: '貫通弾', desc: 'ブロックを貫通' },
  bomb: { color: '#FF4500', icon: '💣', name: '爆弾', desc: '周囲3x3を爆破' },
  slow: { color: '#87CEEB', icon: '⏱️', name: 'スロー', desc: '落下速度ダウン' },
  downshot: { color: '#9932CC', icon: '⬇️', name: '下方射撃', desc: '下にも弾を発射' },
};

export const SKILLS: Record<SkillType, SkillInfo> = {
  laser: { icon: '⚡', name: '縦レーザー', desc: '自機の列の山を、低い列へ崩す', color: '#FFD700', key: KEY_BINDINGS.skill1.label },
  blast: {
    icon: '💥',
    name: '一斉射撃',
    desc: '全部の列へ1発ずつ撃つ',
    color: '#FF6347',
    key: KEY_BINDINGS.skill2.label,
  },
  clear: { icon: '✨', name: '最下段消し', desc: `最下段を消す。空き${SWEEP_LINE_GAPS}マス以内なら1ライン`, color: '#00CED1', key: KEY_BINDINGS.skill3.label },
};

// レスポンシブ ブレイクポイント定数
export const BREAKPOINTS = {
  mobile: 480,
  tablet: 768,
  desktop: 1024,
} as const;

// 同時消しボーナス倍率テーブル
export const SIMULTANEOUS_LINE_BONUS: Record<number, number> = {
  1: 1.0,
  2: 1.5,
  3: 2.0,
  4: 3.0,
};

// コンボシステム定数
export const COMBO_CONFIG: ComboConfig = {
  windowMs: 2000,
  maxMultiplier: 5.0,
  skillBonusInterval: 5,
  skillBonusAmount: 10,
  multiplierTable: [
    { minCombo: 0, multiplier: 1.0 },
    { minCombo: 2, multiplier: 1.5 },
    { minCombo: 3, multiplier: 2.0 },
    { minCombo: 5, multiplier: 3.0 },
    { minCombo: 8, multiplier: 4.5 },
    { minCombo: 10, multiplier: 5.0 },
  ],
} as const;

// フローティングスコア表示位置の範囲（盤面に対する割合）
export const FLOATING_SCORE_POSITION = {
  xOffsetRatio: 0.3,
  xRangeRatio: 0.4,
  yOffsetRatio: 0.6,
  yRangeRatio: 0.2,
} as const;

// フローティングスコアの最大同時表示数
export const MAX_FLOATING_SCORES = 10;

// ハイスコアエフェクトの表示時間（ms）
export const HIGH_SCORE_EFFECT_DURATION = 3000;

// エフェクト・タイミング定数
export const EFFECT = {
  laser: { duration: 300 },
  explosion: { duration: 250 },
  blast: { duration: 400 },
  dropTrail: { duration: 250 },
  fireworks: {
    count: 5,
    particlesPerBurst: 12,
    colors: ['#FF6B6B', '#4ECDC4', '#FFEAA7', '#FFD700'],
    updateInterval: 50,
    gravity: 0.06,
    velocityScale: 0.4,
    lifeLoss: 0.02,
  },
} as const;

export const DEMO_SLIDES: DemoSlide[] = [
  {
    title: '🎮 遊び方',
    content: [
      ...CONTROL_HELP.map(({ action, label, note }) => `${action}: ${label}${note && `（${note}）`}`),
      'ブロックを撃つと、当たったマスが',
      '真下か両隣の一番低い列へ落ちる',
      '水色の枠が次に当たるマス、影が落ちる先',
    ],
  },
  {
    title: '🎯 クリア条件',
    content: [
      'ラインを揃えて消そう！',
      ...CONFIG.stages.map((n, i) => `Stage ${i + 1}: ${n}ライン（${STAGE_RULES[i].name}）`),
      '全部クリアするとエンドレスへ進める',
    ],
  },
  {
    title: '💯 得点',
    content: [
      '続けて当てるとコンボ！',
      `ラインの点が最大${COMBO_CONFIG.maxMultiplier}倍になる`,
      'マスの点はステージごとに上限あり',
      '稼ぐならラインを揃えよう',
    ],
  },
  {
    title: '⚡ パワーアップ',
    content: Object.values(POWER_TYPES).map(p => `${p.icon} ${p.name}: ${p.desc}`),
  },
  {
    title: '🌟 必殺技',
    content: [
      'ゲージ100%で発動可能！',
      ...Object.values(SKILLS).map(s => `${s.key} ${s.icon} ${s.name}: ${s.desc}`),
    ],
  },
  {
    title: '💡 コツ',
    content: [
      '影が金色の★なら、撃つとラインが揃う',
      '白い枠のブロックは硬い。2発当てよう',
      '光るブロックでパワーアップ！',
      'ピンチ時は必殺技で打開！',
      '赤線を超えるとゲームオーバー',
    ],
  },
];
