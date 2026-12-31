/**
 * 色と大きさ。値は .docs/hyakki-20261225-01/reference.md の「見た目」による。
 * 地は漆黒か黒にし、墨は罫線と二次的な文字だけに使う（decisions.md）。
 */
export const COLORS = {
  shikkoku: '#0d0015',
  kuro: '#2b2b2b',
  sumi: '#595857',
  kinari: '#fbfaf5',
  /** 朱。彩色の絵の朱に寄せた色。漆黒の地に使う（資料の色見本の #eb6101 は、絵と並べると橙に見えた） */
  shu: '#d9552b',
  /** 朱墨。和紙の地の上の、朱の文字と枠に使う（朱のままでは明暗比が足りない） */
  shuInk: '#8f2410',
  /** 古びた和紙。彩色の絵の紙の色に合わせた地（資料の色見本には無い） */
  washi: '#e1b688',
  /** 灯の当たった和紙。盤の、選択中の行・列のマスの地 */
  washiLit: '#f8e8c8',
  /** 霧のかかった和紙。絵巻の、まだ開いていない枠の地 */
  washiDim: '#b39673',
  /** 和紙の上の薄い墨。盤の×に使う */
  usuzumi: '#4a4038',
} as const;

/**
 * マスの一辺（CSS px）。当たり判定の下限 24px を上回り、
 * 10×10 と行の数字が幅 390px に収まる大きさにする（目安は 28〜32px）。
 */
export const CELL_SIZE_PX = 28;

/**
 * 幅の狭い画面で、幅の広い盤面（15×15）を出すときのマスの一辺。
 * 行の数字（最長5個）と15マスが、幅 390px に収まる大きさ。この盤だけ、当たり判定の下限 24px を下げる（decisions.md）。
 */
export const COMPACT_CELL_SIZE_PX = 22;

/** もっと幅の狭い画面での、マスの一辺。幅 375px なら収まる。それより狭ければ、これより小さくせずに盤を横に送る */
export const NARROW_CELL_SIZE_PX = 21;

/** この幅以下の画面では、幅の広い盤面のマスを NARROW_CELL_SIZE_PX にする */
export const NARROW_MAX_WIDTH_PX = 389;

/** 拡大表示のマスの一辺（目安は 28〜32px） */
export const ZOOMED_CELL_SIZE_PX = 30;

/** 列がこの数以上の盤面を「幅の広い盤面」として扱う（10×10 は含めない） */
export const WIDE_BOARD_MIN_COLS = 11;

/** この幅以下の画面では、幅の広い盤面を詰めて出す */
export const COMPACT_MAX_WIDTH_PX = 599;

/** 5マスごとに罫線を太くして、数えやすくする */
export const BLOCK_SIZE = 5;

/** 切り替えや問題選びのボタンの最小の大きさ（CSS px） */
export const CONTROL_SIZE_PX = 48;

/**
 * 書体（reference.md「フォント」）。主は Shippori Mincho（manifest.ts の font で読み込む）。
 * 読み込めないとき・欠けた字は、第2候補の Noto Serif JP、端末の明朝体の順に補う。
 */
/**
 * 行の高さ。書体の寸法に任せず、数値で決める。
 * 書体はページを開いたあとに届くので、任せると届いた瞬間に行の高さが変わり、盤面が動いてしまう。
 */
export const LINE_HEIGHT = 1.5;

export const FONT_FAMILY = "'Shippori Mincho', 'Noto Serif JP', serif";

/** 和紙の地。写した絵の下に敷く。background-blend-mode: multiply と合わせて使う */
export const PAPER_BACKGROUND = `
  radial-gradient(circle at 20% 30%, rgba(89, 88, 87, 0.12), transparent 60%),
  radial-gradient(circle at 80% 70%, rgba(195, 145, 67, 0.14), transparent 55%),
  ${COLORS.washi}`;
