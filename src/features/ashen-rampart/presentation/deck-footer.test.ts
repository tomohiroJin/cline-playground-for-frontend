/**
 * デッキを組む画面の足元の帯（区切りと「下にまだ札があります」）のテスト
 */
import { DECK_FOOTER_COLORS, isContentHiddenBelow, MORE_CARDS_BELOW_TEXT } from './deck-footer';
import { contrastRatio } from './contrast';
import { COLORS } from './theme';
import { WCAG_NON_TEXT_CONTRAST_MIN } from './board-colors';

/** WCAG 1.4.3 の通常の文字の最低比 */
const WCAG_TEXT_CONTRAST_MIN = 4.5;

describe('isContentHiddenBelow（札の一覧の下端が帯の上端より下に隠れているか）', () => {
  it('一覧の下端が帯の上端より下なら隠れている', () => {
    expect(isContentHiddenBelow(700, 536)).toBe(true);
  });

  it('一覧の下端が帯の上端より上なら隠れていない（一番下までスクロールした後は帯との間に隙間がある）', () => {
    expect(isContentHiddenBelow(524, 536)).toBe(false);
  });

  it('ちょうど接しているなら隠れていない', () => {
    expect(isContentHiddenBelow(536, 536)).toBe(false);
  });

  it('小数の丸めによる 1px 以内の差は隠れているとみなさない', () => {
    expect(isContentHiddenBelow(536.8, 536)).toBe(false);
    expect(isContentHiddenBelow(537, 536)).toBe(false);
  });

  it('1px を超えて下にあれば隠れている', () => {
    expect(isContentHiddenBelow(537.5, 536)).toBe(true);
  });
});

describe('足元の帯の配色', () => {
  it('帯の地は札の一覧の地（dominant）と別の不透明な色', () => {
    expect(DECK_FOOTER_COLORS.background).not.toBe(COLORS.dominant);
    expect(DECK_FOOTER_COLORS.background).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('帯の上端の線は札の一覧の地に対して 3:1 以上（区切りとして見える）', () => {
    expect(contrastRatio(DECK_FOOTER_COLORS.line, COLORS.dominant)).toBeGreaterThanOrEqual(
      WCAG_NON_TEXT_CONTRAST_MIN
    );
  });

  it('帯の中の文字（灰白）と手がかりの文字（好機の色）は帯の地に対して 4.5:1 以上', () => {
    // 危険の文字色（エラーの行）は帯の外（帯の下）に出すので、ここでは問わない
    expect(contrastRatio(COLORS.secondary, DECK_FOOTER_COLORS.background)).toBeGreaterThanOrEqual(
      WCAG_TEXT_CONTRAST_MIN
    );
    expect(contrastRatio(COLORS.opportunity, DECK_FOOTER_COLORS.background)).toBeGreaterThanOrEqual(
      WCAG_TEXT_CONTRAST_MIN
    );
  });

  it('始めるボタン（好機の地に dominant の文字）は帯の地の上でも 3:1 以上で浮く', () => {
    expect(contrastRatio(COLORS.opportunity, DECK_FOOTER_COLORS.background)).toBeGreaterThanOrEqual(
      WCAG_NON_TEXT_CONTRAST_MIN
    );
  });
});

describe('手がかりの文言', () => {
  it('本人が選んだ文言のまま', () => {
    expect(MORE_CARDS_BELOW_TEXT).toBe('下にまだ札があります ▼');
  });
});
