/**
 * 色と大きさ。値は .docs/hyakki-20261225-01/reference.md の「見た目」による。
 * 地は漆黒か黒にし、墨は罫線と二次的な文字だけに使う（decisions.md）。
 */
export const COLORS = {
  shikkoku: '#0d0015',
  kuro: '#2b2b2b',
  sumi: '#595857',
  kinari: '#fbfaf5',
  shu: '#eb6101',
} as const;

/**
 * マスの一辺（CSS px）。当たり判定の下限 24px を上回り、
 * 10×10 と行の数字が幅 390px に収まる大きさにする（目安は 28〜32px）。
 */
export const CELL_SIZE_PX = 28;

/** 5マスごとに罫線を太くして、数えやすくする */
export const BLOCK_SIZE = 5;

/** 切り替えや問題選びのボタンの最小の大きさ（CSS px） */
export const CONTROL_SIZE_PX = 48;
