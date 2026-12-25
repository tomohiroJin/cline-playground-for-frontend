// カード選択画面のカードの配置（描画とタップの判定で共有する）

import { CANVAS } from './constants';

export const DRAFT_CARD = { width: 180, height: 250, gap: 30, top: 220 } as const;

/** index 番目のカードの左端の x 座標 */
export const getDraftCardX = (index: number, cardCount: number): number => {
  const { width, gap } = DRAFT_CARD;
  const totalWidth = width * cardCount + gap * (cardCount - 1);
  return (CANVAS.WIDTH - totalWidth) / 2 + index * (width + gap);
};

/** 座標（Canvas 内部の単位）にあるカードの番号。無ければ -1 */
export const findDraftCardAt = (x: number, y: number, cardCount: number): number => {
  const { width, height, top } = DRAFT_CARD;
  if (y < top || y > top + height) return -1;
  return Array.from({ length: cardCount }, (_, i) => getDraftCardX(i, cardCount))
    .findIndex(left => x >= left && x <= left + width);
};
