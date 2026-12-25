/**
 * 絵巻の枠に出す、写した絵の大きさ。
 */

/** 写した絵の1マスの大きさの上限（CSS px） */
const MAX_INK_SIZE_PX = 8;

/** 写した絵の幅の上限。枠の幅（112px）から、左右の余白を引いた大きさ */
export const PICTURE_MAX_WIDTH_PX = 96;

/** 写した絵の1マスの大きさ。15×15 でも枠の幅に収まるよう、列の数で決める */
export const getInkSize = (columns: number): number =>
  Math.min(MAX_INK_SIZE_PX, Math.floor(PICTURE_MAX_WIDTH_PX / Math.max(columns, 1)));
