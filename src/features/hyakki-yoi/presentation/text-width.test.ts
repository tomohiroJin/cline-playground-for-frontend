import { fitWideText, getCompactRowClueWidthEm, getRowClueWidthEm } from './text-width';

describe('fitWideText（全角の文字が入るボタンの最小の幅）', () => {
  it('字の数ぶんの幅（1字 1.15em）に、左右の余白と枠線を足す', () => {
    expect(fitWideText(4, 12)).toBe('calc(4.60em + 28px)');
  });

  it('枠線の太さを渡せる', () => {
    expect(fitWideText(2, 10, 0)).toBe('calc(2.30em + 20px)');
  });
});

describe('getRowClueWidthEm（行の数字を並べる枠の幅）', () => {
  it('数字1つなら、1字ぶん', () => {
    expect(getRowClueWidthEm([[3]])).toBeCloseTo(0.75);
  });

  it('数字が並ぶ行は、字の数と、あいだの数で決まる', () => {
    expect(getRowClueWidthEm([[1, 2, 3]])).toBeCloseTo(0.75 * 3 + 0.4 * 2);
  });

  it('2桁の数字は、2字ぶん', () => {
    expect(getRowClueWidthEm([[10, 2]])).toBeCloseTo(0.75 * 3 + 0.4);
  });

  it('いちばん長い行に合わせる', () => {
    expect(getRowClueWidthEm([[1], [2, 2, 2], [15]])).toBeCloseTo(0.75 * 3 + 0.4 * 2);
  });

  it('数字の無い行は「0」を出すので、1字ぶん', () => {
    expect(getRowClueWidthEm([[]])).toBeCloseTo(0.75);
  });

  it('行が無ければ 0', () => {
    expect(getRowClueWidthEm([])).toBe(0);
  });
});

describe('getCompactRowClueWidthEm（詰めた盤の、行の数字の枠の幅）', () => {
  it('「！」を重ねる余りを足す', () => {
    expect(getCompactRowClueWidthEm([[1, 2]])).toBeCloseTo(0.7 * 2 + 0.6 + 0.8);
  });

  it('いちばん長い5個の行では余りを足さず、12px の字と 22px のマス15個で、幅 390px に収まる', () => {
    const width = getCompactRowClueWidthEm([[2, 2, 1, 1, 1]]);

    expect([Number(width.toFixed(2)), width * 12 + 2 + 22 * 15 <= 390]).toEqual([4.7, true]);
  });
});
