import { HAND_LIMIT } from '../domain/cards/deck';

/**
 * 灰燼の城壁 - 画面共通レイアウト定数
 *
 * 共通ヘッダー（App.tsx）は非表示のフルスクリーンルートでも、代わりに
 * `FloatingHomeButton`（position: fixed; top: 12px; left: 12px; 40x40px）が
 * 常に画面左上に重なって表示される（設計書 §7 の実測で判明。ブリーフ記載の
 * `<header>` 要素は本ゲームのルートには存在しなかった）。
 *
 * このボタンは App.tsx の共通レイヤーで 14 ゲームすべてが依存しているため
 * 共通側は変更せず、各画面の実装側で余白を確保して吸収する。
 *
 * 実測値: ボタン下端 = top(12px) + height(40px) = 52px。
 * 52px ちょうどだと縁が接するため、8px の余裕を足して 64px を採用する。
 */
export const HEADER_CLEARANCE = '64px';

/**
 * 戦闘中に高さが変わる要素を置かないための「予約した枠」の高さ（反復7 段階2・設計書 §4.0 a）
 *
 * 段階1 の試遊で「画面のサイズがコロコロ変わり、戦闘開始時に慌てる」と言われた。
 * 一時表示（拒否理由・能力表示・溢れ通知・ライフが減った理由）が出るたびに
 * 盤面と手札が押し下げられていた。一時表示は空のときも同じ高さを占める枠に出す。
 */
/** 拒否理由の1行 */
export const BOARD_INFO_LINE_PX = 20;
/** 拒否理由と能力表示の間 */
export const BOARD_INFO_GAP_PX = 4;
/**
 * 情報の列の拒否理由／能力表示の枠（反復7 画面の寸法・設計書 §3.2）
 *
 * 能力表示は情報の列（320〜480px）では折り返す。最悪と思われる塔（支援2種と高台）で
 * 320px の文字の枠に約65〜86px（第4版の検証者の模型）。拒否理由の行を足して 104px を予約する。
 * Task 12 の E2E で、支援と高台つきの塔の能力表示がこの枠に収まることを測る。
 * （段階2 の「能力表示を1行 36px に固定し横へ流す」枠はこれに置き換えた）
 */
export const INSPECT_WRAP_SLOT_PX = 104;
/** 手札の上の通知の1行 */
export const HAND_NOTICE_LINE_PX = 20;
/** 手札の上の通知の行数（これを超える通知は優先順の下位を出さない） */
export const HAND_NOTICE_MAX_LINES = 2;

/**
 * 画面の寸法（反復7 画面の寸法・設計書 §3.2・§3.4）
 *
 * 段階2 の試遊で、手札が開始時点で画面の下の外（札の行の上端 1077px）にあった。
 * どの画面も表示領域の大きさを前提に組まれていなかった。基準は 1280×720。
 */
/** 横並びの上の帯（1行） */
export const TOP_BAND_PX = 64;
/** 縦1列の上の帯（2行 × 44px） */
export const TOP_BAND_STACKED_PX = 88;

/** 手札の札1段の高さ（1280・1024 の実測。Task 7 で縦1列の簡略化した札でも測り直す） */
export const HAND_CARD_ROW_PX = 50;
/** 手札の帯のうち札の段以外（余白16＋行間16＋資源の行22＋通知2行40＋線1） */
export const HAND_BAND_FIXED_PX = 95;
/** 札の段の間 */
export const HAND_ROW_GAP_PX = 8;
/** 札の段の数から手札の帯の高さを出す。帯の高さは枚数で変わらない（設計書 §3.4） */
export const handBandPx = (rows: number): number =>
  HAND_BAND_FIXED_PX + rows * HAND_CARD_ROW_PX + (rows - 1) * HAND_ROW_GAP_PX;
/** 横並びの手札の帯（札1段） */
export const HAND_BAND_PX = handBandPx(1);
/** 手札の枠の数。魔力炉は手札に魔力炉が無いとき上限を1枚超えて入る（deck.ts の drawOne） */
export const HAND_SLOT_COUNT = HAND_LIMIT + 1;
/** 縦1列の手札の格子（6枚ぶん。段の数を固定して帯の高さを決定的にする） */
export const STACKED_HAND_LAYOUT = {
  narrow: { maxWidth: 480, columns: 2, rows: 3 },
  wide: { columns: 3, rows: 2 },
} as const;

/** 情報の列の幅。固定幅にし、盤面側が残りを取る */
export const INFO_COLUMN_WIDTH = 'clamp(320px, 30vw, 480px)';
export const BOARD_COLUMNS = 9;
export const BOARD_ROWS = 7;
export const CELL_MAX_PX = 96;
export const BOARD_MAX_PX = CELL_MAX_PX * BOARD_COLUMNS;
/** 盤面の枠の上下左右の余白 */
export const BOARD_PADDING_PX = 12;
/** 敵の欄の下の「続きがあります」の1行（出し入れで高さが揺れないよう常に予約する） */
export const MORE_BELOW_LINE_PX = 20;

export const SIDE_BY_SIDE_MIN_WIDTH_PX = 1024;
export const LOW_SCREEN_MIN_SIDE_BY_SIDE_HEIGHT_PX = 500;
/** 横並び: 幅 1024px 以上・横長・高さ 500px 以上 */
export const MEDIA_SIDE_BY_SIDE = `(min-width: ${SIDE_BY_SIDE_MIN_WIDTH_PX}px) and (min-height: ${LOW_SCREEN_MIN_SIDE_BY_SIDE_HEIGHT_PX}px) and (orientation: landscape)`;
/**
 * 低い画面: 手札の帯を固定しない。上限を 499.98px にするのは、表示倍率で高さが
 * 499.5px のような端数になったとき、横並びにも低い画面にも入らない隙間を作らないため
 */
export const MEDIA_LOW = `(max-height: ${LOW_SCREEN_MIN_SIDE_BY_SIDE_HEIGHT_PX - 0.02}px)`;
/** 縦1列で手札を2列にする幅 */
export const MEDIA_STACKED_NARROW_HAND = `(max-width: ${STACKED_HAND_LAYOUT.narrow.maxWidth}px)`;

/**
 * 手札の札を簡略化する（数値はコストだけ・属性バッジを隠す・絵を 28px）条件（反復7 画面の寸法・設計書 §3.2・§3.4・§9 の5）
 *
 * 実測（2026-12-04・`…-hand-measure.json`・簡略化なし・6枚の手札 `six-card-hand.json`）:
 * 横並びは 1720px で切れず 1600px で徹甲弩が切れる。1枠は (幅 − 56)/6 で、徹甲弩の枠 277px が要るので 1718px 以上。
 * 縦1列の3列は 870px で切れず 800px で切れる。1枠 277px には 864px 以上が要る。
 * 余裕を取らずに、切れずに測れた幅の1px手前までを簡略化する。
 */
export const HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX = 1719;
export const HAND_COMPACT_STACKED_MAX_WIDTH_PX = 869;
// カンマの後に空白を入れない。styled-components（stylis）は出力でこの空白を消すので、
// 入れるとテストで CSS の文字列を探せない（検証2回目で実測）
export const MEDIA_HAND_COMPACT = [
  `(max-width: ${HAND_COMPACT_STACKED_MAX_WIDTH_PX}px)`,
  `${MEDIA_SIDE_BY_SIDE} and (max-width: ${HAND_COMPACT_SIDE_BY_SIDE_MAX_WIDTH_PX}px)`,
].join(',');
