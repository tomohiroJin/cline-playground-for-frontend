/**
 * 灰燼の城壁 - 盤面の地面の色（見た目の作り直し・設計書 2026-12-04 §6）
 *
 * 地面は BoardTerrain の SVG（草原・土の道・岩の高台・ぬかるみ・城）で描き、セルは透明にして上に重ねる。
 * 草原は彩度を落とし、回復の緑（COLORS.heal）と明度で区別できるようにする（緑＝回復の決まりを残す）。
 * 道と草原、HP バーの縁（dominant）と草原・道、レーン印・矢印と道は、いずれも 3:1 以上に保つ
 * （board-colors.test.ts が計算で守る）。
 *
 * 射程は盤面の塗りでは出さず、乗せたマスの知らせで出す（画面の寸法の設計書 §3.5.2）。
 */
import { COLORS } from './theme';
import { compositeOver } from './contrast';

/** 網目の点の不透明度（secondary を暗い地に重ねる） */
const MESH_DOT_OPACITY = 0.75;

export const BOARD_COLORS: Record<'grass' | 'grassBlade' | 'road' | 'roadEdge' | 'rock' | 'mud' | 'meshDot', string> = {
  /** 草原の地。彩度を落とした緑（本人の選択「落ち着いた草原」2026-12-04） */
  grass: '#5a6b46',
  /** 草原の短い草の線。地より少し明るい緑 */
  grassBlade: '#6c7f55',
  /** 土の道。草原に対して約 3.17:1 */
  road: '#d4bd92',
  /** 道の縁。道より暗い茶 */
  roadEdge: '#8a6d45',
  /** 高台の岩の台 */
  rock: '#6f7466',
  /** 滞留のぬかるみ（道の上の水たまり） */
  mud: '#6b4f33',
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
 * 印は暗い色（COLORS.dominant）で描き、opacity 付きで合成した実際の色が明るい道に対して
 * 3:1 を満たすようにここで固定する（board-colors.test.ts が compositeOver で検査。約 7.2:1）。
 */
export const LANE_MARK_OPACITY = 0.85;

/**
 * CellArrow（進行方向の矢印）の不透明度。BoardGrid.tsx の CellArrow が実際に使う値。
 *
 * 印と同じく dominant で描く。道に対して約 8.1:1。
 */
export const CELL_ARROW_OPACITY = 0.9;

/**
 * 置けないセルの灰色の斜線（見た目の作り直し設計書 §10。本人「斜め斜線のグレイっぽい感じがいい」2026-12-04）
 *
 * 色は網目の点と同じ meshDot（覆いを重ねた草原・道に対する 3:1 の検査をそのまま使う）。
 * 角度は 45 度（作り直しの前の赤い射程の斜線 135 度とは逆向き）。
 */
export const BLOCKED_HATCH_ANGLE_DEG = 45;
const BLOCKED_HATCH_WIDTH_PX = 2;
const BLOCKED_HATCH_PERIOD_PX = 8;

export const BLOCKED_HATCH_IMAGE =
  `repeating-linear-gradient(${BLOCKED_HATCH_ANGLE_DEG}deg, ` +
  `${BOARD_COLORS.meshDot} 0 ${BLOCKED_HATCH_WIDTH_PX}px, ` +
  `transparent ${BLOCKED_HATCH_WIDTH_PX}px ${BLOCKED_HATCH_PERIOD_PX}px)`;
