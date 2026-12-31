/**
 * 写した絵の大きさ（絵巻の枠と、写し終えた直後の画面）。
 */

/** 写した絵の1マスの大きさの上限（CSS px） */
const MAX_INK_SIZE_PX = 8;

/** 写した絵の幅の上限。枠の幅（112px）から、左右の余白を引いた大きさ */
export const PICTURE_MAX_WIDTH_PX = 96;

/** 写した絵の1マスの大きさ。15×15 でも枠の幅に収まるよう、列の数で決める */
export const getInkSize = (columns: number): number =>
  Math.min(MAX_INK_SIZE_PX, Math.floor(PICTURE_MAX_WIDTH_PX / Math.max(columns, 1)));

/** 写し終えた直後に見せる絵の幅の上限。背の低い画面でも、絵・名前・朱印が一度に見える大きさ */
const FINISHED_MAX_WIDTH_PX = 280;

/** 写し終えた直後に見せる絵の、1マスの大きさ。すき間が出ないよう、整数にする */
export const getFinishedInkSize = (columns: number): number => Math.floor(FINISHED_MAX_WIDTH_PX / Math.max(columns, 1));
