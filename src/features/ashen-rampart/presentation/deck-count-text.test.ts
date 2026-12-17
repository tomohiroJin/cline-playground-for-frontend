import { deckRemainingText, copiesText } from './deck-count-text';

describe('デッキの残り枚数の文言（画面の寸法の設計書 §4.2）', () => {
  it('足りないときは「あと N 枚」', () => {
    expect(deckRemainingText(17, 20)).toBe('あと3枚');
    expect(deckRemainingText(0, 20)).toBe('あと20枚');
  });
  it('ちょうどのときは「20枚そろいました」', () => {
    expect(deckRemainingText(20, 20)).toBe('20枚そろいました');
  });
  it('多いときは「N 枚多い」（＋ は20枚で止まらない）', () => {
    expect(deckRemainingText(22, 20)).toBe('2枚多い');
  });
  it('札ごとは「入れた枚数 / 上限」（本人の選んだ形）', () => {
    expect(copiesText(2, 3)).toBe('2 / 3');
  });
});
