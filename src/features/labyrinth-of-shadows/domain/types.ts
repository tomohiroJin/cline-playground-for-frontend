import { CONFIG } from './config';
import { CONTENT } from './content';

// ==================== TYPES ====================
export type Difficulty = keyof typeof CONFIG.difficulties;
export type EntityType = keyof typeof CONTENT.items;
export type SoundName = keyof typeof CONTENT.sounds;
export type EnemyType = 'wanderer' | 'chaser' | 'teleporter';
export type EnemyAIState = 'patrol' | 'chase' | 'search';

/** 大広間。拡大済みの迷路での左上のセルと一辺の長さ */
export interface Hall {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

/** 迷宮に置いた手記。x・y はセルの座標 */
export interface NoteSpot {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  got: boolean;
}

/** 投擲中の石 */
export interface StoneProjectile {
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  /** 飛行距離の累計（最大飛距離の判定に使う） */
  traveled: number;
}

export interface Entity {
  x: number;
  y: number;
}

export interface Player extends Entity {
  angle: number;
  stamina: number;
}

/** 鍵の音に気づいた追跡型の動き。来る → 鍵のあった場所を捜す → 見つからなければ闇に消える */
export interface KeyCall {
  phase: 'coming' | 'searching';
  /** 動き出すまでの残り時間（ms） */
  wait: number;
  /** 鍵の音が鳴り続ける残り時間（ms）。この間は、隠れない限り居場所が伝わる */
  noiseLeft: number;
  /** 鍵のあった場所 */
  readonly key: Entity;
  /** 気づいたときにいた場所。消えたあと、ここへ戻る */
  readonly home: Entity;
}

export interface Enemy extends Entity {
  dir: number;
  active: boolean;
  actTime: number;
  lastSeenX: number;
  lastSeenY: number;
  type: EnemyType;
  path: { x: number; y: number }[];
  pathTime: number;
  teleportCooldown: number;
  /** AI 状態機械の現在状態 */
  aiState: EnemyAIState;
  /** 捜索状態の残り時間（ms） */
  searchTimer: number;
  /** 追跡中に視線を失ってからの経過時間（ms） */
  loseSightTimer: number;
  /** 鍵の音に気づいている間だけ入る */
  keyCall?: KeyCall;
}

export interface Item extends Entity {
  type: EntityType;
  got: boolean;
  /** 捕縛時に落とした鍵は true（再回収時にスコア/コンボを与えない目印） */
  dropped?: boolean;
}

/** 1プレイの振り返りに使う回数 */
export interface PlayStats {
  /** 追跡型に見つかった回数 */
  spotted: number;
  /** ダメージを受けた回数 */
  hits: number;
  /** 投げた小石の数 */
  stonesUsed: number;
}

/** 脱出時のスコアの内訳 */
export interface ScoreBreakdown {
  /** 探索中に得た点（鍵・回復薬の加点からダメージの減点を引いたもの） */
  readonly explore: number;
  readonly clear: number;
  readonly time: number;
  readonly lives: number;
  readonly noDamage: number;
  readonly stealth: number;
  /** 難易度の倍率。上の合計に掛ける */
  readonly multiplier: number;
  readonly total: number;
}

export interface GameState {
  maze: number[][];
  hall?: Hall;
  items: Item[];
  notes: NoteSpot[];
  enemies: Enemy[];
  difficulty: Difficulty;
  player: Player;
  exit: Entity;
  keys: number;
  reqKeys: number;
  time: number;
  lives: number;
  maxLives: number;
  hiding: boolean;
  /** 隠れ場所の中心。この中でだけ隠れられる */
  hideSpots: readonly Entity[];
  /** 隠れ場所を壁とみなした迷路。見失った追跡型はこの中を歩く（省略時は maze） */
  searchMaze?: number[][];
  /** 鍵を取った音で、あと何回追跡型を呼ぶか */
  keyCallsLeft: number;
  /** 隠れ場所に初めて入ったときの案内を出したか */
  hideSpotIntroduced: boolean;
  energy: number;
  invince: number;
  sprinting: boolean;
  speedBoost: number;
  eSpeed: number;
  gTime: number;
  lastT: number;
  timers: { footstep: number; enemySound: number; heartbeat: number };
  msg: string | null;
  msgTimer: number;
  score: number;
  stats: PlayStats;
  /** 脱出したときだけ入る */
  scoreBreakdown?: ScoreBreakdown;
  combo: number;
  lastKeyTime: number;
  explored: Record<string, boolean>;
  /** 石の所持数 */
  stones: number;
  /** 加速チャージの所持数（Eキー/ボタンで発動） */
  speedCharges: number;
  /** 敵位置表示の残り時間 ms（地図取得でセット、>0 の間ミニマップに全敵表示） */
  enemyRevealTimer: number;
  /** 飛行中の石 */
  stoneProjectiles: StoneProjectile[];
  /** 敵の発見可能距離（難易度依存） */
  sightRange: number;
  /** 敵の捜索持続時間 ms（難易度依存） */
  searchDuration: number;
}

/** 敵の状態変化アラート（索敵UIマーカーの元データ） */
export interface EnemyAlert {
  readonly kind: 'spotted' | 'searching';
  readonly x: number;
  readonly y: number;
}
