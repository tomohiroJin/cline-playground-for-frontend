import type { Board } from './board';
import { listRiddleSlots, limitReadable } from './riddle';
import { ROSTER } from './roster';
import { SEAL_THRESHOLDS } from './seal';

/** 20マスのうち painted マスを塗った盤（正しいかどうかは問わない） */
const boardOf = (painted: number): Board => [Array.from({ length: 20 }, (_, col) => (col < painted ? 'filled' : 'blank'))];
const TWENTY = [Array.from({ length: 20 }, () => true)];

/** 読めない字を ○ にして、1つの文字列にする */
const show = (riddle: string, order: string, count: number): string =>
  listRiddleSlots(riddle, order, count)
    .map(({ char, readable }) => (readable ? char : '○'))
    .join('');

describe('limitReadable（いまの塗りで、読めてよい字の数の上限）', () => {
  it('塗りがちょうど50%までは、1字も読めない', () => {
    expect([0, 5, 10].map((painted) => limitReadable(boardOf(painted), TWENTY, 'あいうえ'))).toEqual([0, 0, 0]);
  });

  it('50%を超えると1字から始まり、塗りが進むほど増え、並びの字の数で止まる', () => {
    expect([11, 13, 15, 17, 18, 19, 20].map((painted) => limitReadable(boardOf(painted), TWENTY, 'あいうえ'))).toEqual([
      1, 2, 3, 4, 4, 4, 4,
    ]);
  });

  it('続きの無い問題（護符の紋）では、いつも0', () => {
    expect(limitReadable(boardOf(20), TWENTY, '')).toBe(0);
  });
});

describe('listRiddleSlots（控えの続きの、1字ずつの並び）', () => {
  it('決めた順に、字の場所へ現れる。同じ字は左から', () => {
    expect([0, 1, 2, 3].map((count) => show('ばかばな', 'ばばか', count))).toEqual(['○○○○', 'ば○○○', 'ば○ば○', 'ばかば○']);
  });

  it('読点は、1字も読めないうちは隠し、1字でも読めたら一緒に見せる', () => {
    expect([show('開けば人、棒', '人ばけ開', 0), show('開けば人、棒', '人ばけ開', 1)]).toEqual(['○○○○○○', '○○○人、○']);
  });
});

describe('控えの続きの割りかた（12体の一覧）', () => {
  const RIDDLES = ROSTER.map(({ id, riddle, riddleOrder }) => ({ id, riddle, riddleOrder }));

  it.each(RIDDLES)('$id: 最後の1字と読点のほかを、ちょうど1度ずつ現す', ({ riddle, riddleOrder }) => {
    const body = [...riddle].slice(0, -1).filter((char) => char !== '、');

    expect([...riddleOrder].sort()).toEqual(body.sort());
  });

  it.each(RIDDLES)('$id: 現しきっても、最後の1字は残る', ({ riddle, riddleOrder }) => {
    expect(show(riddle, riddleOrder, 99)).toBe(`${[...riddle].slice(0, -1).join('')}○`);
  });

  /** その字が見えると、3枚の札から答えが実質分かる字 */
  const TELLING: Readonly<Record<string, string>> = {
    onibi: '持',
    karakasa: '開',
    biwa: '弾',
    katawaguruma: '片',
    hitotsume: '帳',
    rokurokubi: '遠',
    kitsune: '装',
    nekomata: '裂',
    okuriokami: '後',
    tengu: '晴',
    nue: '鳴',
  };

  it.each(Object.entries(TELLING))('%s: 答えが分かる字「%s」は、塗りが朱の境目（80%%）に届くまで現れない', (id, char) => {
    const order = ROSTER.find((yokai) => yokai.id === id)?.riddleOrder ?? '';
    const cells = [Array.from({ length: 1000 }, () => true)];
    const board: Board = [Array.from({ length: 1000 }, (_, col) => (col < SEAL_THRESHOLDS.sumi * 1000 - 1 ? 'filled' : 'blank'))];

    expect([...order].slice(0, limitReadable(board, cells, order))).not.toContain(char);
  });
});
