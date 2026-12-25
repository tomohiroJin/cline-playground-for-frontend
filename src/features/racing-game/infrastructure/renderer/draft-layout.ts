// カード選択画面のカードの配置と文字の大きさ（描画とタップの判定で共有する）
//
// Canvas は内部 900×700 のまま画面の幅に合わせて縮むため、狭い画面では文字も小さくなる。
// 表示幅ごとに配置を選び、縮んだ後の説明文が読める大きさになるようにする。

import { CANVAS } from './constants';

interface DraftLayoutBase {
  readonly width: number;
  readonly height: number;
  readonly gap: number;
  readonly top: number;
  /** 文字の大きさ（Canvas 内部の単位） */
  readonly font: {
    readonly icon: number;
    readonly name: number;
    readonly rarity: number;
    readonly description: number;
  };
}

/** カードを横に並べる配置。各文字の縦位置はカードの上端から（category だけ下端から） */
interface DraftColumns extends DraftLayoutBase {
  readonly direction: 'columns';
  readonly font: DraftLayoutBase['font'] & { readonly category: number };
  readonly offset: {
    readonly icon: number;
    readonly name: number;
    readonly rarity: number;
    readonly divider: number;
    readonly description: number;
    readonly category: number;
  };
}

/** カードを縦に積む配置 */
interface DraftRows extends DraftLayoutBase {
  readonly direction: 'rows';
}

export type DraftLayout = DraftColumns | DraftRows;

/** PC・タブレット */
export const WIDE_DRAFT: DraftColumns = {
  direction: 'columns',
  width: 180, height: 250, gap: 30, top: 220,
  font: { icon: 36, name: 16, rarity: 14, description: 13, category: 12 },
  offset: { icon: 45, name: 85, rarity: 110, divider: 125, description: 150, category: 20 },
};

/** 横持ちのスマートフォン。画面が低いので、縦に積まずにカードを広げる */
export const MEDIUM_DRAFT: DraftColumns = {
  direction: 'columns',
  width: 280, height: 340, gap: 20, top: 210,
  font: { icon: 48, name: 26, rarity: 22, description: 23, category: 20 },
  offset: { icon: 45, name: 95, rarity: 130, divider: 152, description: 182, category: 22 },
};

/** 縦持ちのスマートフォン */
export const NARROW_DRAFT: DraftRows = {
  direction: 'rows',
  width: 870, height: 188, gap: 14, top: 98,
  font: { icon: 72, name: 44, rarity: 38, description: 40 },
};

/** Canvas の表示幅（CSS px）に合う配置を選ぶ。幅が分からないとき（0）は PC の配置にする */
export const selectDraftLayout = (displayWidth: number): DraftLayout => {
  if (displayWidth <= 0 || displayWidth >= 640) return WIDE_DRAFT;
  return displayWidth >= 450 ? MEDIUM_DRAFT : NARROW_DRAFT;
};

/** index 番目のカードの左上の座標 */
export const getDraftCardPosition = (
  layout: DraftLayout,
  index: number,
  cardCount: number,
): { x: number; y: number } => {
  const { width, height, gap, top } = layout;
  if (layout.direction === 'rows') {
    return { x: (CANVAS.WIDTH - width) / 2, y: top + index * (height + gap) };
  }
  const totalWidth = width * cardCount + gap * (cardCount - 1);
  return { x: (CANVAS.WIDTH - totalWidth) / 2 + index * (width + gap), y: top };
};

/** 座標（Canvas 内部の単位）にあるカードの番号。無ければ -1 */
export const findDraftCardAt = (layout: DraftLayout, x: number, y: number, cardCount: number): number =>
  Array.from({ length: cardCount }, (_, i) => getDraftCardPosition(layout, i, cardCount))
    .findIndex(card => x >= card.x && x <= card.x + layout.width && y >= card.y && y <= card.y + layout.height);
