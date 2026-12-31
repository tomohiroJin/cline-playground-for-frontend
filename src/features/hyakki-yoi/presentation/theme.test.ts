import { COLORS } from './theme';

/** WCAG の相対輝度 */
const toLuminance = (hex: string): number => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/** WCAG の明暗比（1〜21） */
const toContrast = (first: string, second: string): number => {
  const [light = 0, dark = 0] = [toLuminance(first), toLuminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
};

/** 本文の文字に要る明暗比（WCAG 2.x、AA） */
const AA_TEXT = 4.5;

describe('COLORS（色の値と明暗比）', () => {
  it('朱のほかの色の値は、資料（reference.md「見た目」）の色見本のとおりである', () => {
    const { shikkoku, kuro, sumi, kinari } = COLORS;

    expect({ shikkoku, kuro, sumi, kinari }).toEqual({
      shikkoku: '#0d0015',
      kuro: '#2b2b2b',
      sumi: '#595857',
      kinari: '#fbfaf5',
    });
  });

  it('資料の明暗比の表と合う（生成り／漆黒 約19.5、生成り／黒 約13.5）', () => {
    const ratios = [toContrast(COLORS.kinari, COLORS.shikkoku), toContrast(COLORS.kinari, COLORS.kuro)].map(
      (ratio) => Math.round(ratio * 2) / 2,
    );

    expect(ratios).toEqual([19.5, 13.5]);
  });

  /** 画面で使っている「文字の色／地の色」の組み合わせ */
  it.each([
    ['生成りの文字／漆黒の地（画面の本文）', COLORS.kinari, COLORS.shikkoku],
    ['和紙色の文字／漆黒の地（まだ開いていない札）', COLORS.washi, COLORS.shikkoku],
    ['漆黒の文字／朱の地（名札）', COLORS.shikkoku, COLORS.shu],
    ['漆黒の文字／生成りの地（ボタン）', COLORS.shikkoku, COLORS.kinari],
    ['漆黒の文字／和紙の地（盤の数字、解いた枠、札）', COLORS.shikkoku, COLORS.washi],
    ['漆黒の文字／霧の和紙の地（開いていない枠、外した札）', COLORS.shikkoku, COLORS.washiDim],
    ['朱墨の文字／和紙の地（選択中の数字）', COLORS.shuInk, COLORS.washi],
    ['生成りの文字／朱墨の地（矛盾の「！」）', COLORS.kinari, COLORS.shuInk],
    ['紙色の文字／朱墨の地（見立ての朱印）', COLORS.washiLit, COLORS.shuInk],
  ])('%s は、本文の文字に要る明暗比（4.5）を満たす', (_, text, ground) => {
    expect(toContrast(text, ground)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  /** 盤のマスの見分け。塗り・×・選択中の枠は、ふつうのマスの上でも、選択中の行・列の上でも見分けられること */
  it.each([
    ['ふつうのマス', COLORS.washi],
    ['選択中の行・列のマス', COLORS.washiLit],
  ])('%s の上で、塗りは 10、×と選択中の枠は 4.5 以上の明暗比がある', (_, ground) => {
    expect([
      toContrast(COLORS.shikkoku, ground) >= 10,
      toContrast(COLORS.usuzumi, ground) >= AA_TEXT,
      toContrast(COLORS.shuInk, ground) >= AA_TEXT,
    ]).toEqual([true, true, true]);
  });

  it('選択中の行・列の地と、ふつうのマスの地の差は、生成りの盤だったとき（1.27）より大きい', () => {
    expect(toContrast(COLORS.washiLit, COLORS.washi)).toBeGreaterThan(1.5);
  });

  it('墨は、漆黒の地の文字には使えない（明暗比が足りない）', () => {
    expect(toContrast(COLORS.sumi, COLORS.shikkoku)).toBeLessThan(AA_TEXT);
  });
});
