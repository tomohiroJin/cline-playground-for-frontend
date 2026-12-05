import { deckRemainingText, copiesText } from './deck-count-text';

describe('デッキの残り枚数の文言（画面の寸法の設計書 §4.2）', () => {
  it('足りないときは「あと N 枚」', () => {
    expect(deckRemainingText(9, 12)).toBe('あと3枚');
    expect(deckRemainingText(0, 12)).toBe('あと12枚');
  });
  it('ちょうどのときは「12枚そろいました」', () => {
    expect(deckRemainingText(12, 12)).toBe('12枚そろいました');
  });
  it('多いときは「N 枚多い」（＋ は12枚で止まらない）', () => {
    expect(deckRemainingText(14, 12)).toBe('2枚多い');
  });
  it('札ごとは「入れた枚数 / 上限」（本人の選んだ形）', () => {
    expect(copiesText(2, 3)).toBe('2 / 3');
  });
});
