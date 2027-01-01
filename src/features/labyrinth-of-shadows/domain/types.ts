import { CONFIG } from './config';
import { CONTENT } from './content';
import type { OmenId } from './omens';

// ==================== TYPES ====================
export type Difficulty = keyof typeof CONFIG.difficulties;
export type EntityType = keyof typeof CONTENT.items;
export type SoundName = keyof typeof CONTENT.sounds;
/** 手に持つ道具 */
export type ToolType = 'speed' | 'candle' | 'ward' | 'bell';
/** ？箱の中身。noise は罠 */
export type BoxContent = ToolType | 'stones' | 'noise';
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

/** 床に置いた道具 */
export interface PlacedTool extends Entity {
  readonly type: Exclude<ToolType, 'speed'>;
  /** 蝋燭は消えるまで、鈴は次に鳴るまでの時間（ms） */
  left: number;
  ringsLeft: number;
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

/**
 * 鍵の音に気づいた追跡型の動き。
 * 来る → 鍵のあった場所を捜す →（2本目からは1体が隠れ場所を覗く）→ 見つからなければ闇に消える
 */
export interface KeyCall {
  phase: 'coming' | 'searching' | 'inspecting';
  /** 動き出すまでの残り時間（ms） */
  wait: number;
  /** 鍵の音が鳴り続ける残り時間（ms）。この間は、隠れない限り居場所が伝わる */
  noiseLeft: number;
  /** 鍵の音を頼りに追う速さ（セル/ms） */
  readonly noiseSpeed: number;
  /** 覗きに行く隠れ場所の中心 */
  readonly inspect?: Entity;
  /** 覗き込んでいる残り時間（ms） */
  stareLeft: number;
  /** 覗いて見つけたか。見つけた相手は、格子の中でも見失わない */
  hasFound?: boolean;
  /** 最後の鍵で目を覚ました影か。捜しても消えず、何度でも追ってくる */
  readonly relentless: boolean;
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
  /** テレポート型がこれから跳ぶ先と、跳ぶまでの時間（ms） */
  warp?: Entity & { left: number };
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
  /** ？箱（trap）の中身。省くと罠 */
  content?: BoxContent;
  /** 捕縛時に落とした鍵は true（再回収時にスコア/コンボを与えない目印） */
  dropped?: boolean;
}

/** 影に触れられた理由 */
export type HitCause =
  | 'inspected' // 疑われた隠れ場所に居続けた
  | 'seenHiding' // 見られたまま隠れた
  | 'grazed' // 隠れている所を、通りすがりに触れられた
  | 'exhausted' // 隠れゲージが尽きた
  | 'escape' // 最後の鍵の後、追いつかれた
  | 'keyNoise' // 鍵の音を頼りに追いつかれた
  | 'chased' // 見つかって追いつかれた
  | 'wanderer'
  | 'teleporter';

/** 1プレイの振り返りに使う回数 */
export interface PlayStats {
  /** 追跡型に見つかった回数 */
  spotted: number;
  /** ダメージを受けた回数 */
  hits: number;
  /** 投げた小石の数 */
  stonesUsed: number;
  /** 鍵の音で来た影を、すべてやり過ごした回数 */
  evaded: number;
  /** 使った道具の数 */
  toolsUsed: number;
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
  /** 最後の鍵を取り、影がすべて目を覚ましたか */
  escaping: boolean;
  /** 最後に触れられた理由 */
  hitCause?: HitCause;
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
  /** 手に持っている道具（Eキー/ボタンで使う） */
  tool?: ToolType;
  /** 床に置いた道具 */
  placed: PlacedTool[];
  /** 最後に札が影を封じた所と時刻（gTime） */
  sealed?: { readonly x: number; readonly y: number; readonly at: number };
  /** 今夜の気配 */
  omen: OmenId;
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
