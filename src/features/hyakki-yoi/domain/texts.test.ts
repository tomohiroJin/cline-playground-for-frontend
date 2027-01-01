import type { Hint } from './hint';
import { ROSTER } from './roster';
import {
  AKATSUKI_LINE_PREFIX,
  COMMENTARIES,
  describeHint,
  findCommentary,
  MISS_TEXT,
  TALISMAN_DONE_TEXT,
  TALISMAN_GUIDE,
  TALISMAN_TITLE,
} from './texts';

/** 字数。空白や改行を除いた文字の数 */
const countCharacters = (text: string): number => [...text.replace(/\s/g, '')].length;

/**
 * 仕様の期待値。暁の図鑑文の最後の1文と一字一句同じにする（design.md「2本の対応づけ」）。
 * 傘は design.md の見本、ほかは「12体の断章の役割」の表から、宵と暁のセッションで決めた。変えるときは暁の側と同時に変える。
 */
const EXPECTED_AKATSUKI_LINES: Readonly<Record<string, string>> = {
  oni: '顔は見ていない。',
  onibi: '灯だけが歩いていた。',
  karakasa: '足の数は覚えていない。',
  biwa: '誰も弾いていないのに鳴った。',
  hitotsume: 'おれも控えた。',
  kitsune: '火の数を数えた。',
  nekomata: '跳びかかって来たのは、たぶん猫だった。',
  katawaguruma: '見なかったから、ここにいる。',
  rokurokubi: '塀の上を顔だけが渡った。',
  okuriokami: '後ろにいた。',
  tengu: '誰も投げていない。',
  nue: '名は、絵師にも分からないだろう。',
};

/** 禁じ手（design.md 5章「文体」） */
const FORBIDDEN_WORDS = ['空亡', '封印', '契約', '名を返す', '友人', '晴明', '頼政', '名指し', '登録'];

const ALL_TEXTS = [MISS_TEXT, TALISMAN_TITLE, TALISMAN_GUIDE, TALISMAN_DONE_TEXT, ...Object.values(COMMENTARIES).flatMap((c) => [c.body, c.akatsukiLine])];

const COMMENTARY_CASES = Object.entries(COMMENTARIES).map(([id, commentary]) => [id, commentary] as const);

describe('解説文', () => {
  it('名簿の12体すべてに、解説文がある', () => {
    expect(Object.keys(COMMENTARIES).sort()).toEqual(ROSTER.map((yokai) => yokai.id).sort());
  });

  it('「暁の帖では」の1行が、12体とも仕様の期待値と一致する（品質ゲート9）', () => {
    expect(Object.fromEntries(ROSTER.map((yokai) => [yokai.id, findCommentary(yokai.id)?.akatsukiLine]))).toEqual(
      EXPECTED_AKATSUKI_LINES,
    );
  });

  it('鵺の解説文は、怪物に名が無かったことを書く（decisions.md「訂正」）', () => {
    expect(findCommentary('nue')?.body).toContain('名を付けていない');
  });

  it.each(COMMENTARY_CASES)('%s の解説文は 120〜200字である（品質ゲート7）', (_, commentary) => {
    const length = countCharacters(commentary.body);

    expect([length >= 120, length <= 200]).toEqual([true, true]);
  });

  it.each(COMMENTARY_CASES)('%s の解説文は、師の控えとして謎かけを引いて終わる', (id, commentary) => {
    const riddle = ROSTER.find((yokai) => yokai.id === id)?.riddle;

    expect([commentary.body.includes('師の控えには'), commentary.body.includes(`『${riddle}』`)]).toEqual([true, true]);
  });

  it.each(COMMENTARY_CASES)('%s の解説文に区分ラベルが1つ以上ある', (_, commentary) => {
    expect(commentary.labels.length).toBeGreaterThan(0);
  });

  it.each(COMMENTARY_CASES)('%s の「暁の帖では」の1行は、仕様の期待値と一字一句同じである', (id, commentary) => {
    expect(commentary.akatsukiLine).toBe(EXPECTED_AKATSUKI_LINES[id]);
  });

  it('「暁の帖では：」の頭は決まった書き方にする', () => {
    expect(AKATSUKI_LINE_PREFIX).toBe('暁の帖では：');
  });

  it('解説文の無い id には undefined を返す', () => {
    expect(findCommentary('kappa')).toBeUndefined();
  });
});

describe('文章の決まり', () => {
  it.each(FORBIDDEN_WORDS)('どの文章も、禁じ手の「%s」を使わない', (word) => {
    expect(ALL_TEXTS.filter((text) => text.includes(word))).toEqual([]);
  });

  it('見立てを外したときの一言は、用語「見立て」を使う', () => {
    expect(MISS_TEXT).toContain('見立て');
  });

  it('見立てを外したときの一言は、朱印への影響を伝える', () => {
    expect(MISS_TEXT).toContain('この絵の朱印は墨になる。');
  });
});

describe('手がかりの一言', () => {
  const step = (axis: 'row' | 'col', index: number, mark: 'filled' | 'crossed'): Hint => ({
    kind: 'step',
    line: { axis, index },
    cell: { row: axis === 'row' ? index : 14, col: axis === 'row' ? 14 : index },
    mark,
  });
  const MISTAKES: ReadonlyArray<Hint> = [
    { kind: 'mistaken', contradicted: true },
    { kind: 'mistaken', contradicted: false },
  ];

  it('1回目は行か列だけを、2回目はマスと置く印を伝える', () => {
    expect([describeHint(step('row', 6, 'filled'), false), describeHint(step('col', 11, 'filled'), false)]).toEqual([
      '次に進むのは7行目。もう一度でマスも示す。',
      '次に進むのは12列目。もう一度でマスも示す。',
    ]);
    expect([describeHint(step('row', 6, 'filled'), true), describeHint(step('col', 11, 'crossed'), true)]).toEqual([
      '7行15列は、塗るマス。',
      '15行12列は、×のマス。',
    ]);
  });

  it('写しちがいのときは、マスも行も列も言わない', () => {
    const texts = MISTAKES.flatMap((hint) => [describeHint(hint, false), describeHint(hint, true)]);

    expect(texts.filter((text) => /[0-9行列]/.test(text))).toEqual([]);
  });

  it('どの文も、幅の狭い画面の2行（全角11字ずつ）に、文の切れ目で収まる', () => {
    const widthOf = (text: string): number => [...text].reduce((sum, char) => sum + (/[0-9]/.test(char) ? 0.5 : 1), 0);
    const hints = [step('row', 14, 'filled'), step('col', 14, 'crossed'), ...MISTAKES];
    const sentences = hints.flatMap((hint) => [describeHint(hint, false), describeHint(hint, true)]).map((text) => text.split(/(?<=。)/));

    expect(sentences.filter((lines) => lines.length > 2 || lines.some((line) => widthOf(line) > 11))).toEqual([]);
  });
});
