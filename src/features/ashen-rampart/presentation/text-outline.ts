/**
 * 灰燼の城壁 - 盤面の上の文字の縁取り（見た目の作り直し設計書 §10）
 *
 * 盤面は明るい道と暗い草原が並ぶので、どちらの地の上でも読めるよう
 * 白い文字に暗い縁を付ける（本人「黒縁白や白縁黒みたいにきれいな感じで」2026-12-04）。
 * 縁は text-shadow の8方向（斜めも入れて切れ目を作らない）。
 */
import { COLORS } from './theme';

/** 縁の太さ（px） */
const OUTLINE_PX = 1.5;

const DIRECTIONS: readonly (readonly [number, number])[] = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];

export const TEXT_OUTLINE_SHADOW = DIRECTIONS.map(
  ([x, y]) => `${x * OUTLINE_PX}px ${y * OUTLINE_PX}px 0 ${COLORS.dominant}`
).join(', ');

/** 縁取り文字の色（白系） */
export const OUTLINE_TEXT_COLOR = COLORS.secondary;
