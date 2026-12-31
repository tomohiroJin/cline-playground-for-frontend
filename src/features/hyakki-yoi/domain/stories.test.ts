import {
  ENDING_SCENES,
  findDueInterlude,
  findOwnNote,
  INTERLUDES,
  INTRO_SCENES,
  isInterludeId,
  isOwnNoteId,
  listReadableInterludes,
  OWN_NOTE_AFTER_TEXT,
  OWN_NOTES,
} from './stories';

const ALL_SCENES = [...INTRO_SCENES, ...INTERLUDES.map(({ scene }) => scene), ...ENDING_SCENES];
const ALL_TEXTS = [...ALL_SCENES.flatMap(({ text, alt }) => [text, alt]), ...OWN_NOTES.map(({ text }) => text), OWN_NOTE_AFTER_TEXT];

/** 禁じ手（design.md 5章「文体」） */
const FORBIDDEN_WORDS = ['空亡', '封印', '契約', '名を返す', '友人', '晴明', '頼政', '名指し', '登録'];

describe('物語の場面', () => {
  it('導入3場面、幕間3つ、結末3場面がある', () => {
    expect([INTRO_SCENES.length, INTERLUDES.length, ENDING_SCENES.length]).toEqual([3, 3, 3]);
  });

  it('9つの場面に、それぞれ違う絵が付く', () => {
    expect(new Set(ALL_SCENES.map(({ image }) => image)).size).toBe(9);
  });

  it('幕間は、三体・七体・十体を写したときに出す', () => {
    expect(INTERLUDES.map(({ solvedCount, title }) => `${solvedCount}:${title}`)).toEqual(['3:余白の手', '7:師の字', '10:曲がった行']);
  });

  it('赤い円が朝日か守りの火かを、どちらとも決めない', () => {
    expect(ENDING_SCENES[0]?.text).toContain('朝の日と書く者あり、守りの火と書く者あり');
  });

  it.each(FORBIDDEN_WORDS)('どの文章も、禁じ手の「%s」を使わない', (word) => {
    expect(ALL_TEXTS.filter((text) => text.includes(word))).toEqual([]);
  });
});

/** 送り狼を含めて count 体を写したところ */
const withWolf = (solvedCount: number, currentId = 'nue') => ({ solvedCount, currentId, isSolved: () => true });
/** 送り狼だけを残して count 体を写したところ */
const withoutWolf = (solvedCount: number) => ({ solvedCount, currentId: 'tengu', isSolved: (id: string) => id !== 'okuriokami' });

describe('findDueInterlude（「次へ」の前に出す幕間）', () => {
  it.each([
    [2, undefined],
    [3, 'yohaku'],
    [4, undefined],
    [7, 'shi'],
    [8, undefined],
    [10, 'kodomo'],
    [11, undefined],
    [12, undefined],
  ])('%i体を写したとき', (count, expected) => {
    expect(findDueInterlude(withWolf(count), [])?.id).toBe(expected);
  });

  it('一度見た幕間は出さない', () => {
    expect(findDueInterlude(withWolf(3), ['yohaku'])).toBeUndefined();
  });

  it('「曲がった行」は狼の絵の裏の話なので、十体に届いても狼がまだなら待ち、狼を写したところで出す', () => {
    expect([
      findDueInterlude(withoutWolf(10), []),
      findDueInterlude(withWolf(11, 'okuriokami'), [])?.id,
      findDueInterlude(withWolf(11, 'okuriokami'), ['kodomo']),
    ]).toEqual([undefined, 'kodomo', undefined]);
  });
});

describe('listReadableInterludes（読み返せる幕間）', () => {
  it.each([
    [2, []],
    [3, ['yohaku']],
    [9, ['yohaku', 'shi']],
    [12, ['yohaku', 'shi', 'kodomo']],
  ])('%i体を写していれば、届いた数のぶんを読み返せる', (count, expected) => {
    expect(listReadableInterludes(withWolf(count), []).map(({ id }) => id)).toEqual(expected);
  });

  it('狼がまだなら「曲がった行」は並べない。ただし、もう読んだ幕間は並べる', () => {
    expect([[], ['kodomo'] as const].map((seen) => listReadableInterludes(withoutWolf(10), seen).map(({ id }) => id))).toEqual([
      ['yohaku', 'shi'],
      ['yohaku', 'shi', 'kodomo'],
    ]);
  });
});

describe('自分の控え', () => {
  it('3つから選ぶ', () => {
    expect(OWN_NOTES.map(({ text }) => text)).toEqual(['見たとおりに写した', 'ひとつだけ、描き足した', 'まだ、見られている']);
  });

  it('選んでいなければ、控えは無い', () => {
    expect([findOwnNote(undefined), findOwnNote('added')?.text]).toEqual([undefined, 'ひとつだけ、描き足した']);
  });
});

describe('保存の値の確かめ', () => {
  it('知っている id だけを受け付ける', () => {
    expect([isInterludeId('shi'), isInterludeId('x'), isInterludeId(3), isOwnNoteId('added'), isOwnNoteId('x'), isOwnNoteId(undefined)]).toEqual([
      true,
      false,
      false,
      true,
      false,
      false,
    ]);
  });
});
