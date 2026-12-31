/**
 * 照明・後処理のムードパラメータを一元管理する純粋モジュール。
 * R3F は jsdom テスト不可のため、見た目を決める数値をここに集約してテスト可能にする。
 * 現行の暗紫フォグ＋橙トーチ路線を「深化」させる（路線変更はしない）。
 */

/** 迷宮のムード色（現行値を起点に深化） */
export const MOOD = {
  /** 指数フォグ色（暗紫） */
  fog: '#05040a',
  /** フォグ密度（広間の奥や縦穴まで見えるよう、少し薄くした） */
  fogDensity: 0.1,
  /** 環境光色（石壁の寒色に寄せる） */
  ambient: '#5a6a92',
  /** 床からの照り返し。上下で差を付け、形を見せる */
  ground: '#2b2430',
  /** 環境光強度 */
  ambientIntensity: 1,
  /** トーチ火の橙 */
  torch: '#ffb060',
} as const;

/**
 * トーチの多周波フリッカ（GameController の既存合成式を抽出）。
 * 時刻 timeSec に対し決定論的。概ね 0.0〜1.0 付近を返す。
 */
export const torchFlicker = (timeSec: number): number =>
  Math.sin(timeSec * 3.7) * 0.3 +
  Math.sin(timeSec * 7.1) * 0.15 +
  Math.sin(timeSec * 11.3) * 0.05 +
  0.5;

/** トーチ点光源の基準強度（物理ベース照明準拠で高め） */
const TORCH_BASE_INTENSITY = 13;
/** フリッカによる強度振幅 */
const TORCH_FLICKER_AMP = 3;

/**
 * トーチ強度。reducedMotion 時は揺らぎを止めて一定値にする
 * （design-ui-ux-principles のマイクロアニメーション規約）。
 * 見上げると、掲げたトーチの真横の壁が見えてしまうので、上を向くほど弱める
 */
export const torchIntensity = (flicker: number, reducedMotion: boolean, pitch = 0): number =>
  (TORCH_BASE_INTENSITY + (reducedMotion ? 0.5 : flicker) * TORCH_FLICKER_AMP) * (1 - Math.max(0, pitch));

/** トーチ点光源の減衰の強さと、届く距離（セル） */
export const TORCH_DECAY = 1.6;
export const TORCH_DISTANCE = 10;

/**
 * トーチを目線より上に掲げる高さ（セル）。
 * 目と同じ高さだと、壁に寄ったときに目の前の壁が光源から 0.2 セルになり、
 * 明るさが白飛びの域まで上がる。見上げたときは、見える範囲も上がるのでさらに高く掲げる
 */
export const torchLift = (pitch: number): number => 1 + Math.max(0, pitch) * 0.66;

/** 色調変換の前に掛ける、画面全体の明るさ。にじみの判定には影響しない */
export const EXPOSURE = 1.35;

/** Bloom（発光体のにじみ）設定。壁・床は閾値を超えないため にじまない */
export const BLOOM_CONFIG = {
  intensity: 0.9,
  luminanceThreshold: 0.95,
  luminanceSmoothing: 0.2,
  mipmapBlur: true,
} as const;

/** Vignette（周辺減光）設定。閉塞感と視線集中 */
export const VIGNETTE_CONFIG = {
  offset: 0.3,
  darkness: 0.7,
} as const;

/** Bloom 強度。reducedMotion 時は控えめに固定 */
export const bloomIntensity = (reducedMotion: boolean): number =>
  reducedMotion ? 0.5 : BLOOM_CONFIG.intensity;
