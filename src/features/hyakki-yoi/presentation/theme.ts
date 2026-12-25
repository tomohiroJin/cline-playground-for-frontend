/**
 * 色と大きさ。値は .docs/hyakki-20261225-01/reference.md の「見た目」による。
 * 地は漆黒か黒にし、墨は罫線だけに使う（decisions.md）。
 */
export const COLORS = {
  shikkoku: '#0d0015',
  kuro: '#2b2b2b',
  sumi: '#595857',
  kinari: '#fbfaf5',
  shu: '#eb6101',
} as const;

/** マスの一辺（CSS px）。当たり判定の下限 24px を上回る大きさにする */
export const CELL_SIZE_PX = 44;
