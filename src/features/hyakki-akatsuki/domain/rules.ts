/**
 * 盤面の数値（.docs/hyakki-20261225-01/decisions.md「仮に置いている」）。
 * 7×7、四刻の手数、得点、御札の枚数などは、すべてこのファイルで決める。
 * 値は仮のもので、12/30 の判定で調整する。変えるときはこのファイルだけを直す。
 */

/** 盤面の1辺のマス数 */
export const BOARD_SIZE = 7;

/** 得点 */
export const SCORE = {
  /** 新しい種の見覚え */
  newSpecies: 100,
  /** 見覚え済みの種にもう一度 */
  knownSpecies: 10,
  /** 連続の見覚え（2手目から、この値 × 連続回数） */
  streakUnit: 10,
  /** 刻を1つ生き延びる */
  hourSurvived: 50,
  /** 夜明けまで生き延びる */
  dawn: 200,
} as const;

/** 御札 */
export const CHARM_RULES = {
  /** 開始時に持っている襟の守りの枚数 */
  collarAtStart: 1,
  /** 襟の守りと、酔ったふりの歌を合わせて持てる数 */
  maxTotal: 2,
  /** 新しい種を何体見覚えるごとに、歌を1回分もらえるか */
  speciesPerSong: 3,
} as const;

export const HOUR_IDS = ['boar', 'rat', 'ox', 'tiger'] as const;

export type HourId = (typeof HOUR_IDS)[number];

/** 辻の妖怪（道筋の外で、それぞれの決まりで動く） */
export type TsujiKind = 'hi' | 'okami' | 'ten';

export type HourRule = {
  /** 刻の名前（一文字） */
  readonly name: string;
  readonly place: string;
  readonly turnLimit: number;
  /** 行列の数 */
  readonly processionSize: number;
  readonly tsuji: TsujiKind | undefined;
  /** 最後の何手で、東の列から朝日が差すか（0 なら差さない） */
  readonly sunriseTurns: number;
};

/** 四刻（亥 → 子 → 丑 → 寅）。合計60手 */
export const HOUR_RULES: Readonly<Record<HourId, HourRule>> = {
  boar: { name: '亥', place: '美福門の前', turnLimit: 12, processionSize: 4, tsuji: undefined, sunriseTurns: 0 },
  rat: { name: '子', place: '東洞院', turnLimit: 14, processionSize: 5, tsuji: 'hi', sunriseTurns: 0 },
  ox: { name: '丑', place: '一条戻橋と堀川', turnLimit: 16, processionSize: 6, tsuji: 'okami', sunriseTurns: 0 },
  tiger: { name: '寅', place: '大内裏', turnLimit: 18, processionSize: 7, tsuji: 'ten', sunriseTurns: 3 },
};

/** プレイヤーの開始位置（どの刻も盤の中央） */
export const PLAYER_START = { x: 3, y: 3 } as const;

/** 行列の出発の時差。前の妖怪より minGap〜maxGap 手遅れて入る */
export const PROCESSION_GAP = {
  min: 1,
  /** 行列が4体までの刻 */
  max: 3,
  /** 行列が5体以上の刻（最後尾が刻のうちに入ってこられるように詰める） */
  maxWhenCrowded: 2,
  crowdedFrom: 5,
} as const;

/** 寅の刻の松の木（通れないマス）の数 */
export const PINE_COUNT = 4;

/** 鬼火が現れる手の周期（偶数手だけ現れる） */
export const HI_VISIBLE_PERIOD = 2;

/** 送り狼は、プレイヤーの何手前の位置をたどるか */
export const OKAMI_LAG = 2;

/** 送り狼が襲う、続けての待機の回数 */
export const OKAMI_WAIT_LIMIT = 2;

/** 天狗の危険マスまでの距離（上下左右にちょうどこのマス数） */
export const TEN_REACH = 3;

/** 盤面の採用条件の数値 */
export const ADOPTION = {
  /** どの手番でも、安全なマスがこの数以上ある */
  minSafeCells: 2,
  /** 慎重なボットの得点は、最善点のこの割合以下 */
  carefulRatioMax: 0.35,
  /** 欲張りのボットが見つかる割合は、これ以上 */
  greedyCaughtRatioMin: 0.5,
  /** 1つのシードで作り直す回数の上限 */
  maxAttempts: 20,
} as const;

/** 百鬼夜行日の「大行列」で、各刻の行列に足す数 */
export const GRAND_PROCESSION_EXTRA = 1;

/** 行列の大きさ。grand は、百鬼夜行日の「大行列」 */
export type ProcessionScale = 'usual' | 'grand';
