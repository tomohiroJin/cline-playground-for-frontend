import type { RngApi } from './rng';

// ゲーム画面の種別（D=Daily, P=Practice, TU=Tutorial）
export type ScreenId = 'T' | 'D' | 'P' | 'TU' | 'Y' | 'G' | 'H' | 'HP' | 'R';

// パーク画面内の仮想画面
export type GamePhase = 'idle' | 'announce' | 'warn' | 'judge' | 'perks' | 'cleared' | 'done';

// レーンインデックス（0=L, 1=C, 2=R）
export type LaneIndex = 0 | 1 | 2;

// キャラクターアートの状態
export type ArtKey = 'idle' | 'walk' | 'danger' | 'combo' | 'shield' | 'dead' | 'ghost' | 'safe';

// エモーションパネルの状態
export type EmoKey = 'idle' | 'walk' | 'danger' | 'combo' | 'safe' | 'shield' | 'dead';

// 入力アクション
export type InputAction = 'left' | 'right' | 'up' | 'down' | 'act' | 'back';

// ステージ設定
export interface StageConfig {
  /** サイクル数 */
  readonly cy: number;
  /** ビート速度(ms) */
  readonly spd: number;
  /** 同時障害数 */
  readonly si: number;
  /** フェイク障害有無 */
  readonly fk: boolean;
}

// ランタイムステージ設定（モディファイアで変更可能）
export interface RuntimeStageConfig {
  cy: number;
  spd: number;
  si: number;
  fk: boolean;
  _dblChance?: number;
  _scoreMod?: number;
  _fogShift?: number;
  _calm?: boolean;
}

// プレイスタイル定義
export interface StyleDef {
  readonly nm: string;
  readonly bf: readonly string[];
  readonly df: readonly string[];
  readonly mu: readonly number[];
  readonly wm: number;
  readonly cm: number;
  readonly sh: number;
  readonly sp: number;
  readonly db: number;
  readonly cb: number;
  readonly bfSet: readonly number[];
  readonly autoBlock?: number;
}

// マージ済みスタイル（ゲーム実行時に使用）
export interface MergedStyle {
  mu: number[];
  sf: number[];
  wm: number;
  cm: number;
  sh: number;
  sp: number;
  db: number;
  cb: number;
  bfSet: number[];
  autoBlock: number;
}

// ステージ修飾（モディファイア）
export interface ModDef {
  readonly id: string;
  readonly nm: string;
  readonly ds: string;
  readonly fn: (c: RuntimeStageConfig) => void;
}

/** パークの効果が使う乱数 */
export type PerkRng = Pick<RngApi, 'int' | 'pick'>;

// パーク定義
export interface PerkDef {
  readonly id: string;
  readonly nm: string;
  readonly ds: string;
  readonly tp: 'buff' | 'risk';
  readonly ic: string;
  readonly fn: (g: GameState, rng: PerkRng) => void;
}

// ショップアイテム
export interface ShopItem {
  readonly id: string;
  readonly tp: 's' | 'u';
  readonly nm: string;
  readonly ds: string;
  readonly co: number;
}

// ランクテーブルエントリ
export interface RankEntry {
  readonly test: (score: number, cleared: boolean, stage: number) => boolean;
  readonly g: string;
  readonly c: string;
}

// ランク結果
export interface RankResult {
  readonly g: string;
  readonly c: string;
}

// デイリーチャレンジのプレイ記録
export interface DailyData {
  /** 日次ID（YYYY-MM-DD） */
  date: string;
  /** プレイ済みか */
  played: boolean;
  /** デイリーのベストスコア */
  bestScore: number;
  /** 初回プレイ報酬を受領済みか */
  firstPlayRewarded: boolean;
  /** ベストを出したときの動き（圧縮済み）。この項目ができる前の記録には無い */
  ghost?: string;
}

// セーブデータ
export interface SaveData {
  pts: number;
  plays: number;
  best: number;
  bestSt: number;
  sty: string[];
  ui: string[];
  eq: string[];
  /** デイリーチャレンジデータ（最新1日分のみ） */
  daily?: DailyData;
  /** チュートリアル完了フラグ */
  tutorialDone?: boolean;
  /** 音量の段階（0=消音。無ければ最大） */
  volume?: number;
  /** スタイルの組み合わせごとのベスト（通常モード。キーは loadoutKey） */
  styleBest?: Record<string, number>;
}

/** 倒れた瞬間の盤面 */
export interface DefeatRecord {
  /** 倒れたレーン */
  lane: LaneIndex;
  /** 左から順の、各レーンの様子 */
  lanes: {
    mult: number;
    /** 予告の段数 */
    forecast: number;
    shelterLeft: number;
    /** 障害が落ちたか */
    fell: boolean;
  }[];
}

// ゲーム状態
export interface GameState {
  /** このランで使っているスタイル */
  loadout: string[];
  st: MergedStyle;
  score: number;
  stage: number;
  cycle: number;
  lane: LaneIndex;
  alive: boolean;
  /** 最後のステージまでクリアしたか（EXTRA で倒れても true のまま） */
  cleared: boolean;
  phase: GamePhase;
  shields: number;
  /** スタイルが「各ST1回」で与えるシールドの枚数 */
  styleShields: number;
  /** このステージでまだ使っていない、スタイルのシールドの枚数（shields の内数） */
  stageShields: number;
  frozen: number;
  moveOk: boolean;
  moveCd: number;
  comboCount: number;
  /** このステージでの最大コンボ（ステージのボーナスに使う） */
  maxCombo: number;
  /** ラン全体での最大コンボ */
  runMaxCombo: number;
  riskScore: number;
  total: number;
  /** このステージでのニアミス（ステージのボーナスに使う） */
  nearMiss: number;
  /** ラン全体でのニアミス */
  runNearMiss: number;
  scoreMult: number;
  comboBonus: number;
  slowMod: number;
  speedMod: number;
  revive: number;
  bfAdj: number;
  bfAdjLane: number;
  bfAdjExtra: number;
  baseBonus: number;
  perks: PerkDef[];
  perkChoices: PerkDef[] | null;
  stageMod: ModDef | null;
  curStgCfg: RuntimeStageConfig | null;
  curBf0: number[];
  artState: ArtKey;
  maxStg: number;
  walkFrame: number;
  artFrame: number;
  /** レーンごとの、このステージで避難所があと何回防げるか（避難所でないレーンの値は使わない） */
  shelterLeft: number[];
  curObs?: number[];
  /** 倒れた瞬間の盤面。倒れるまでは無い */
  defeat?: DefeatRecord;
  /** デイリーモードか */
  dailyMode: boolean;
  /** デイリーモードの日次ID（条件の抽選に使う） */
  dailyId?: string;
  /** 練習モードか */
  practiceMode: boolean;
  /** 練習モードで選んだ修飾（無しは null） */
  practiceMod: ModDef | null;
  /** ゴースト記録用ログ（各サイクルの resolve 時のレーン位置） */
  ghostLog: number[];
}
