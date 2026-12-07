/**
 * 灰燼の城壁 - デッキを組む画面の足元の帯（区切りと「下にまだ札があります」）
 *
 * 帯（position: sticky; bottom: 0）が札の一覧の下の段を覆い、本人には
 * 「カード選択画面で既に下が欠けていた」ように見えた（スクロールすれば全部押せた）。
 * 本人が選んだ直し方は「帯を区切って見せる」: 帯は下に貼り付いたまま、色と上の影で
 * 札の一覧とはっきり区切り、一覧の下にまだ見えていない札があるあいだだけ手がかりを出す。
 *
 * jsdom はレイアウトを計算しないので、判定は純粋関数に切り出してユニットテストし、
 * 実際の表示は E2E（e2e/ashen-rampart/deck-footer.spec.ts）で確かめる。
 */
import { COLORS } from './theme';

export const MORE_CARDS_BELOW_TEXT = '下にまだ札があります ▼';

/** 小数の丸めで 1px 食い込むことがあるので、それは「隠れている」に数えない */
const HIDDEN_TOLERANCE_PX = 1;

/**
 * 札の一覧の下端（画面座標）が帯の上端より下に隠れているか
 *
 * 一番下までスクロールすると帯は本来の位置（一覧の下、隙間 12px）に戻るので false になる。
 * 低い画面で帯が固定されない（position: static）ときも、帯は一覧より下にあるので false。
 */
export const isContentHiddenBelow = (contentBottom: number, footerTop: number): boolean =>
  contentBottom - footerTop > HIDDEN_TOLERANCE_PX;

/**
 * 帯の配色。地を一覧の地（dominant）と別の不透明な色にし、上端を灰白の線で切る。
 * 既存の配色トークンを流用する（セルの境界の色を帯の地に、文字の灰白を線に）
 */
export const DECK_FOOTER_COLORS = {
  background: COLORS.grid,
  line: COLORS.secondary,
} as const;

/** 帯の上に落とす影。一覧が帯の「下に潜っている」ことを形で伝える */
export const DECK_FOOTER_SHADOW = '0 -8px 16px rgba(0, 0, 0, 0.6)';
