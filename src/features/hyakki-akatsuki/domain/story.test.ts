import { FAN_HINTS } from './hints';
import { HOUR_IDS } from './rules';
import {
  CAUGHT_CLOSING,
  CAUGHT_LINES,
  EDOKORO_SCENES,
  ENDINGS,
  ENDING_FEW_WITH_FULL_BYOBU,
  ENDING_MANY_WITHOUT_ONI,
  HOUR_CALLS,
  HOUR_SCENES,
  INTRO_SCENES,
  INTRO_WITH_FULL_BYOBU,
  INTRO_WITH_SOME_FANS,
  ZUKAN_CREDO,
  ZUKAN_NOTES,
  endingKindOf,
  endingOf,
  introScenesOf,
} from './story';
import { YOKAI_IDS } from './yokai';

const lengthOf = (text: string): number => [...text].length;
const countOf = (text: string, pattern: RegExp): number => (text.match(pattern) ?? []).length;
/** 最後の1文（句点まで） */
const lastSentenceOf = (text: string): string => text.match(/[^。]+。$/u)?.[0] ?? '';

/**
 * 図鑑文の最後の1文。宵の解説文の「暁の帖では：…」と一字一句同じにする決まり（design.md「2本の対応づけ」）。
 * 2本はコードを共有しないので、同じ文字列を、それぞれのテストに期待値として置く。
 */
const LAST_SENTENCES = {
  oni: '顔は見ていない。',
  hi: '灯だけが歩いていた。',
  kasa: '足の数は覚えていない。',
  biwa: '誰も弾いていないのに鳴った。',
  wa: '見なかったから、ここにいる。',
  me: 'おれも控えた。',
  kubi: '塀の上を顔だけが渡った。',
  kitsune: '火の数を数えた。',
  neko: '跳びかかって来たのは、たぶん猫だった。',
  okami: '後ろにいた。',
  ten: '誰も投げていない。',
  nue: '名は、絵師にも分からないだろう。',
};

/** どの文章にも出さない言葉（design.md 5章「禁じ手」、decisions.md の用語） */
const FORBIDDEN = ['空亡', '陀羅尼', '封印', '契約', '名を返す', '友人', '晴明', '頼政', '名指し', '登録', '退治', '倒し', '討'];

/** 図鑑文に書かないもの: 妖怪の名前、時代、出典 */
const NAMES = ['青鬼', '鬼火', '唐傘', 'からかさ', '琵琶', '片輪車', '一つ目小僧', 'ろくろ首', '狐', '猫又', '狼', '天狗', '鵺', 'ぬえ'];
const ERAS_AND_SOURCES = ['平安', '江戸', '室町', '時代', '今昔', '徒然', '平家', '物語', '絵巻', '伝'];

const ALL_TEXTS: ReadonlyArray<readonly [string, string]> = [
  ...INTRO_SCENES.map(({ id, text }) => [`導入（${id}）`, text] as const),
  ['導入（屏風がそろっている人）', INTRO_WITH_FULL_BYOBU.text],
  ...YOKAI_IDS.map((yokai) => [`白い扇の手がかり（${yokai}）`, FAN_HINTS[yokai].text] as const),
  ...HOUR_IDS.map((hour) => [`刻の場面（${hour}）`, HOUR_SCENES[hour].text] as const),
  ...EDOKORO_SCENES.map(({ id, text }) => [`絵所の場面（${id}）`, text] as const),
  ...HOUR_IDS.map((hour) => [`刻の告げ（${hour}）`, HOUR_CALLS[hour]] as const),
  ...YOKAI_IDS.map((yokai) => [`図鑑文（${yokai}）`, ZUKAN_NOTES[yokai]] as const),
  ...YOKAI_IDS.map((yokai) => [`見つかったときの一言（${yokai}）`, CAUGHT_LINES[yokai]] as const),
  ['見つかったときの結び', CAUGHT_CLOSING],
  ['図鑑の決まり文句', ZUKAN_CREDO],
  ['結末（0〜3）', ENDINGS.few],
  ['結末（0〜3、屏風がそろっている人）', ENDING_FEW_WITH_FULL_BYOBU],
  ['結末（4〜8）', ENDINGS.some],
  ['結末（9〜12）', ENDINGS.many],
  ['結末（9〜11、鬼を見覚えていない夜）', ENDING_MANY_WITHOUT_ONI],
  ['導入（扇が1〜11の人）', INTRO_WITH_SOME_FANS.text],
];

describe('story（暁の文章）', () => {
  describe('どの文章にも共通の決まり', () => {
    it.each(ALL_TEXTS)('%s に、禁じ手の言葉がない', (_name, text) => {
      expect(FORBIDDEN.filter((word) => text.includes(word))).toEqual([]);
    });

    it.each(ALL_TEXTS)('%s は、句点か、せりふの閉じ括弧で終わる', (_name, text) => {
      expect(text).toMatch(/[。」]$/u);
    });

    it.each(ALL_TEXTS)('%s の一人称は「おれ」だけ', (_name, text) => {
      expect(text).not.toMatch(/わたし|私|ぼく|僕|俺|わし|自分/u);
    });
  });

  describe('導入', () => {
    it('2場面で、合わせて150〜220字。最後は、最初の刻の告げで終わる', () => {
      const whole = INTRO_SCENES.map(({ text }) => text).join('');

      expect(INTRO_SCENES.map(({ id }) => id)).toEqual(['intro-byobu', 'intro-eri']);
      expect(lengthOf(whole)).toBeGreaterThanOrEqual(150);
      expect(lengthOf(whole)).toBeLessThanOrEqual(220);
      expect(whole.endsWith(HOUR_CALLS.boar)).toBe(true);
    });

    it('使いの行き先は書かない', () => {
      expect(INTRO_SCENES[0].text).toContain('今夜のうちに行って来い');
    });
  });

  describe('屏風が十二扇そろっている人の導入', () => {
    it('扇が1つも無ければ今までの導入。1扇からと12扇で、1場面めだけが替わる。2場面めと、使いの用事は同じ', () => {
      expect(introScenesOf(0)).toEqual(INTRO_SCENES);
      expect(introScenesOf(1)).toEqual([INTRO_WITH_SOME_FANS, INTRO_SCENES[1]]);
      expect(introScenesOf(11)).toEqual([INTRO_WITH_SOME_FANS, INTRO_SCENES[1]]);
      expect(introScenesOf(12)).toEqual([INTRO_WITH_FULL_BYOBU, INTRO_SCENES[1]]);
      expect(INTRO_WITH_FULL_BYOBU.text).toContain('今夜のうちに行って来い');
      expect(INTRO_WITH_FULL_BYOBU.text).toContain('朱が足りぬ');
    });

    it('1〜11扇の人には、替えるのは最初の1文だけ（集めた扇を並べて見せるので、白いままとは言わない）', () => {
      const rest = (text: string): string => text.slice(text.indexOf('。'));

      expect(INTRO_WITH_SOME_FANS.text).not.toContain('白いまま');
      expect(rest(INTRO_WITH_SOME_FANS.text)).toBe(rest(INTRO_SCENES[0].text));
    });

    it('屏風が白いとは言わない。結末がまた描く話になるので、描き直すことを先に言う', () => {
      expect(INTRO_WITH_FULL_BYOBU.text).not.toContain('白い');
      expect(INTRO_WITH_FULL_BYOBU.text).toContain('描き直す');
    });
  });

  describe('刻の場面と、絵所の場面', () => {
    it.each(HOUR_IDS.map((hour) => [hour, HOUR_SCENES[hour].text] as const))('%s の刻の場面は、4文までで 70字以内（すぐ始められる長さ）', (_hour, text) => {
      expect(countOf(text, /。/gu)).toBeLessThanOrEqual(4);
      expect(lengthOf(text)).toBeLessThanOrEqual(70);
    });

    it.each(EDOKORO_SCENES.map(({ id, text }) => [id, text] as const))('%s は 60〜120字', (_id, text) => {
      expect(lengthOf(text)).toBeGreaterThanOrEqual(60);
      expect(lengthOf(text)).toBeLessThanOrEqual(120);
    });

    it('絵所の場面は、三・六・九・十二扇のぶんがあり、題がある', () => {
      expect(EDOKORO_SCENES.map(({ from, title }) => [from, title])).toEqual([[3, 'ちがう'], [6, 'ほころび'], [9, '筆'], [12, '控え']]);
    });
  });

  describe('刻の告げ', () => {
    it.each(HOUR_IDS.map((hour) => [hour, HOUR_CALLS[hour]] as const))('%s は、刻と場所の2語を体言止めで告げる', (_hour, call) => {
      expect(call).toMatch(/^[亥子丑寅]の刻。[^。]+。$/u);
    });

    it('亥・子・丑・寅の順に告げる', () => {
      expect(HOUR_IDS.map((hour) => HOUR_CALLS[hour][0])).toEqual(['亥', '子', '丑', '寅']);
    });
  });

  describe('図鑑文（12体）', () => {
    const NOTES = YOKAI_IDS.map((yokai) => [yokai, ZUKAN_NOTES[yokai]] as const);

    it('名簿の12体ぶんがある', () => {
      expect(Object.keys(ZUKAN_NOTES).sort()).toEqual([...YOKAI_IDS].sort());
    });

    it.each(NOTES)('%s は 60〜100字', (_yokai, note) => {
      expect(lengthOf(note)).toBeGreaterThanOrEqual(60);
      expect(lengthOf(note)).toBeLessThanOrEqual(100);
    });

    it.each(NOTES)('%s の最後の1文は、宵の「暁の帖では：…」と一字一句同じ', (yokai, note) => {
      expect(lastSentenceOf(note)).toBe(LAST_SENTENCES[yokai]);
    });

    it.each(NOTES)('%s に、妖怪の名前・時代・出典を書かない（宵と対にした最後の1文は除く）', (yokai, note) => {
      const body = note.slice(0, note.length - LAST_SENTENCES[yokai].length);

      expect([...NAMES, ...ERAS_AND_SOURCES].filter((word) => body.includes(word))).toEqual([]);
    });

    it.each(NOTES)('%s は、ひらがなが漢字の2倍以上（ひらがな多め）', (_yokai, note) => {
      expect(countOf(note, /[ぁ-ん]/gu)).toBeGreaterThanOrEqual(countOf(note, /[一-龥]/gu) * 2);
    });

    it.each(NOTES)('%s は過去形で書く（「た。」で終わる文が半分以上）', (_yokai, note) => {
      const sentences = note.split('。').filter((sentence) => sentence !== '');

      expect(sentences.filter((sentence) => /[たっ]$|だった$/u.test(sentence)).length * 2).toBeGreaterThanOrEqual(sentences.length);
    });

    it('最後の1文は、12体でどれも違う', () => {
      expect(new Set(Object.values(LAST_SENTENCES)).size).toBe(12);
    });
  });

  describe('見つかったとき', () => {
    it.each(YOKAI_IDS.map((yokai) => [yokai, CAUGHT_LINES[yokai]] as const))('%s の一言は、1文で 30字以内', (_yokai, line) => {
      expect(countOf(line, /。/gu)).toBe(1);
      expect(lengthOf(line)).toBeLessThanOrEqual(30);
    });

    it('結びは「その夜の話は、ここで途切れる」', () => {
      expect(CAUGHT_CLOSING).toBe('その夜の話は、ここで途切れる。');
    });
  });

  describe('結末', () => {
    it.each([
      [0, 'few'],
      [3, 'few'],
      [4, 'some'],
      [8, 'some'],
      [9, 'many'],
      [12, 'many'],
    ] as const)('見覚えが %d 体なら %s の結末', (count, kind) => {
      expect(endingKindOf(count)).toBe(kind);
    });

    it.each(Object.entries(ENDINGS))('%s は 60〜200字', (_kind, text) => {
      expect(lengthOf(text)).toBeGreaterThanOrEqual(60);
      expect(lengthOf(text)).toBeLessThanOrEqual(200);
    });

    it('3通りとも、夜明けと、名を聞かない絵師から始まる', () => {
      Object.values(ENDINGS).forEach((text) => {
        expect(text.startsWith('東が赤くなった。')).toBe(true);
        expect(text).toContain('絵師は名を聞かなかった。形を言え、とだけ言った。');
      });
    });

    const HAS_ONI = YOKAI_IDS;
    const NO_ONI = YOKAI_IDS.filter((yokai) => yokai !== 'oni');

    it('屏風が十二扇そろっている人の few だけ、最後の1文を替え、白い屏風の絵を出さない', () => {
      const few = endingOf(HAS_ONI.slice(0, 3), 12);

      expect(few).toMatchObject({ kind: 'few', picture: undefined });
      expect(few.text.endsWith('おれは口をあけて、とじた。地べたばかり見ていた。絵師は筆をおいて、おれの顔を長いこと見ていた。')).toBe(true);
      expect(few.text).not.toContain('屏風');
      expect(endingOf(HAS_ONI.slice(0, 3), 11)).toEqual({ kind: 'few', text: ENDINGS.few, picture: 'few' });
      expect(endingOf(HAS_ONI.slice(0, 4), 12)).toEqual({ kind: 'some', text: ENDINGS.some, picture: 'some' });
      expect(endingOf(HAS_ONI, 12)).toEqual({ kind: 'many', text: ENDINGS.many, picture: 'many' });
    });

    it.each([0, 3, 4, 8, 9, 10, 11])('鬼を見覚えていない夜は、%d体を見覚えていても、青い鬼を書かず、鬼の絵も出さない', (count) => {
      [count, 12].forEach((seenCount) => {
        const { text, picture } = endingOf(NO_ONI.slice(0, count), seenCount);

        expect(text).not.toMatch(/青|鬼/u);
        expect(picture).not.toBe('many');
      });
    });

    it('鬼を見覚えていない9体以上の夜は、いちばん右が空いたままの結末', () => {
      const ending = endingOf(NO_ONI.slice(0, 9), 9);

      expect(ending).toEqual({ kind: 'many', text: ENDING_MANY_WITHOUT_ONI, picture: 'some' });
      expect(ending.text.endsWith('絵師は黙って、いちばん右に空きをのこして描いた。')).toBe(true);
    });

    it('鬼を見覚えた9体の夜は、今までどおり', () => {
      expect(endingOf(HAS_ONI.slice(0, 9), 9)).toEqual({ kind: 'many', text: ENDINGS.many, picture: 'many' });
    });

    it.each([
      ['hi', '火を持たない灯。'],
      ['kasa', '開いて閉じる影。'],
    ] as const)('%s を見覚えていない9体以上の夜は、「%s」と言わず、ほかの文はそのまま', (missing, phrase) => {
      const memorized = YOKAI_IDS.filter((yokai) => yokai !== missing);

      expect(ENDINGS.many).toContain(phrase);
      expect(endingOf(memorized, 11)).toEqual({ kind: 'many', text: ENDINGS.many.replace(phrase, ''), picture: 'many' });
    });

    it('9体以上の結末は、絵師がいちばん右に青い鬼を描いて終わる', () => {
      expect(ENDINGS.many.endsWith('絵師は黙って、いちばん右に、青い鬼を描いた。')).toBe(true);
    });
  });
});
