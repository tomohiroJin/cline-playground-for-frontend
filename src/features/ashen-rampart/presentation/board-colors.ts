/**
 * 灰燼の城壁 - 盤面セルの色（反復7 段階2・設計書 §4.0 b / §4.3 #5）
 *
 * 経路は「道」として明るくし縁を付ける。経路外（置ける場所）は据え置きの暗色。
 * 経路と経路外のコントラスト比を 3:1 以上に保つ（board-colors.test.ts が計算で守る）。
 *
 * 射程の警告（§4.3 #5）は**塗りの色ではなく斜線の模様**で出す。
 * 経路外の塗りを明るくして区別すると経路との 3:1 が崩れ、暗くすると経路外と
 * 見分けられない。模様なら地の色を変えずに両立する。
 * 「置けない」は網目が担うので、斜線には別の色（dangerText）を使う。
 */
import { COLORS } from './theme';
import { compositeOver } from './contrast';

/** 網目の点の不透明度（secondary を暗い地に重ねる） */
const MESH_DOT_OPACITY = 0.75;

/** 経路外（置ける場所）の地の色。段階1 から据え置き（斜線の合成の地にも使う） */
const SLOT_COLOR = '#211c19';

/**
 * 射程の斜線の不透明度（画面の寸法の設計書 §3.5.1 の (a)。2026-12-03「お勧めで」で (a) を既定にした。
 * (b) 線 1px・周期 12px と並べて §7.3 の 1b で本人が選ぶ）
 *
 * 選択中に一番目立つ斜線が「置ける印」に読まれていた（§3.5）ので、脇役に下げる。
 * opacity ではなく経路外の地に合成した不透明な色にする（見本と盤面で同じ値を使い、3:1 の検査が見えている色を測る）。
 * 0.7 で経路外に対して約 3.50:1。約 0.62 未満で 3:1 を割る。
 */
export const RANGE_STRIPE_OPACITY = 0.7;
export const RANGE_STRIPE_ANGLE_DEG = 135;
export const RANGE_STRIPE_WIDTH_PX = 2;
export const RANGE_STRIPE_PERIOD_PX = 8;
/** 説明の行の先頭の見本の幅。周期の3倍（線が3本見える。12px 四方では1本しか見えない） */
export const STRIPE_SWATCH_WIDTH_PX = RANGE_STRIPE_PERIOD_PX * 3;

export const BOARD_COLORS: Record<'path' | 'pathEdge' | 'slot' | 'rangeStripe' | 'meshDot', string> = {
  /** 経路（道）。経路外に対して約 3.37:1 */
  path: '#7d6d58',
  /** 経路の縁 */
  pathEdge: '#a39076',
  /** 経路外（置ける場所）。段階1 から据え置き */
  slot: SLOT_COLOR,
  /**
   * 敵の射程が届く経路外に重ねる斜線。射程は「削られる」脅威なので危険系の色。
   * 斜線は経路外にしか出ないので、経路外の地に合成した不透明な色にする（§3.5.1 (a)。
   * opacity は見本も地も暗くするので使わない）
   */
  rangeStripe: compositeOver(COLORS.dangerText, SLOT_COLOR, RANGE_STRIPE_OPACITY),
  /** 置けないセルの網目の点。secondary を基にした灰色（承認）。覆いの上で 3:1 を保つ */
  meshDot: compositeOver(COLORS.secondary, COLORS.dominant, MESH_DOT_OPACITY),
};

/** WCAG 1.4.11（非テキストのコントラスト）の最小比 */
export const WCAG_NON_TEXT_CONTRAST_MIN = 3;

/** 置けないセルに重ねる暗い覆いの不透明度（補助の手がかり。主は網目の形） */
export const BLOCKED_SHADE_OPACITY = 0.6;

/** 覆いを重ねた後の地の色（コントラストの検査に使う） */
export const blockedShadeOver = (background: string): string =>
  compositeOver(COLORS.dominant, background, BLOCKED_SHADE_OPACITY);

/** 0〜1 の不透明度を 2桁の16進にする */
export const alphaHexOf = (alpha: number): string =>
  Math.round(alpha * 255).toString(16).padStart(2, '0');

/** 覆いの色（8桁の16進色。styled-components はそのまま出す） */
export const BLOCKED_SHADE_COLOR = COLORS.dominant + alphaHexOf(BLOCKED_SHADE_OPACITY);

/**
 * LaneMark（レーン印）の不透明度。BoardGrid.tsx の LaneMark が実際に使う値。
 *
 * 経路を明るくした後も、opacity 付きで合成した実際の色が経路に対して
 * 3:1 を満たすようにここで固定する（board-colors.test.ts が compositeOver で検査）。
 * 段階1 の 0.6 では合成後の比が約 2.37:1 に留まり 3:1 を割ったため、0.85 まで上げた
 * （経路外での見た目は変えず、経路の上でだけ濃く見える）。
 */
export const LANE_MARK_OPACITY = 0.85;

/**
 * CellArrow（進行方向の矢印）の不透明度。BoardGrid.tsx の CellArrow が実際に使う値。
 *
 * 段階1 の 0.7 では合成後の比が約 2.68:1 に留まり 3:1 を割ったため、0.9 まで上げた。
 */
export const CELL_ARROW_OPACITY = 0.9;

/** セルの背景。射程の斜線は経路外にだけ重ねる */
export const cellBackgroundOf = ({
  isPath,
  isThreatened,
}: {
  isPath: boolean;
  isThreatened: boolean;
}): string => {
  if (isPath) return BOARD_COLORS.path;
  if (!isThreatened) return BOARD_COLORS.slot;
  return (
    `repeating-linear-gradient(${RANGE_STRIPE_ANGLE_DEG}deg, ` +
    `${BOARD_COLORS.rangeStripe} 0 ${RANGE_STRIPE_WIDTH_PX}px, ` +
    `transparent ${RANGE_STRIPE_WIDTH_PX}px ${RANGE_STRIPE_PERIOD_PX}px), ${BOARD_COLORS.slot}`
  );
};
