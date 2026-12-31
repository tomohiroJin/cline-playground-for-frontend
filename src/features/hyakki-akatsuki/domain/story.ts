/**
 * 物語「写し継ぎ」の暁の文章（.docs/hyakki-20261225-01/ の design.md 5章と、story-brushup.md 3章）。
 * 文章はここにだけ置く（物語は仮の案なので、差し替えがこのファイルで済むように）。
 *
 * 文体の決まり:
 *  - 図鑑文は、童の一人称「おれ」、過去形、ひらがな多め。60〜100字。名前・時代・出典は書かず、見た動き・音・距離だけを書く
 *  - 図鑑文の最後の1文は、宵の解説文の「暁の帖では：…」と一字一句同じにする（期待値は story.test.ts）
 *  - 禁じ手: 「空亡」、経文の本文、「封印」「契約」「名を返す」「友人」、実在人物の名と台詞、怪異を倒す描写
 */
import type { HourId } from './rules';
import { YOKAI_IDS } from './yokai';
import type { YokaiId } from './yokai';

/** 場面の番号。絵（assets/images/<id>.webp）と対にする */
export type SceneId =
  | 'intro-byobu'
  | 'intro-eri'
  | 'intro-soroi'
  | `hour-${HourId}`
  | 'caught'
  | 'edokoro-3'
  | 'edokoro-6'
  | 'edokoro-9'
  | 'edokoro-12'
  | `ending-${EndingKind}`;

/** 絵1枚と、2〜6文の本文 */
export type StoryScene = {
  readonly id: SceneId;
  readonly text: string;
};

/** 導入（2場面）。このあとに、亥の刻の場面を続けて出す */
export const INTRO_SCENES: ReadonlyArray<StoryScene> = [
  {
    id: 'intro-byobu',
    text:
      '正月の屏風が、白いままだった。朱が足りぬ、と絵師が言った。今夜のうちに行って来い、と。それから、おれの顔を見た。「見たものは、形を覚えて帰れ」。覚えて帰れば、描いてやる、と。',
  },
  {
    id: 'intro-eri',
    text:
      '今夜は出てはならぬ夜だと、ばあさまは言った。それでも襟に何かを縫い込んで、耳打ちした。休むときは声に出せ。囲まれたら酔ったふりで歌え。亥の刻。美福門の前。',
  },
];

/** 屏風が十二扇そろっている人の、導入の1場面め。「屏風が、白いままだった」の代わりに出す */
export const INTRO_WITH_FULL_BYOBU: StoryScene = {
  id: 'intro-soroi',
  text:
    '正月の屏風に、十二の扇がそろった。それでも、朱が足りぬ、と絵師が言った。はじめから描き直すのだという。今夜のうちに行って来い、と。それから、おれの顔を見た。「十二の形を、ひと晩で覚えて帰れ」。覚えて帰れば、ひと続きの列に描いてやる、と。',
};

/** 扇が1つ以上ある人の、導入の1場面め。集めた扇をすぐ下に並べるので、「白いままだった」の1文だけを替える */
export const INTRO_WITH_SOME_FANS: StoryScene = {
  id: 'intro-byobu',
  text: INTRO_SCENES[0].text.replace('正月の屏風が、白いままだった。', '正月の屏風に、まだ白いところがあった。'),
};

/** 導入の場面。seenCount は、屏風に入っている扇の数 */
export const introScenesOf = (seenCount: number): ReadonlyArray<StoryScene> => {
  if (seenCount === 0) return INTRO_SCENES;
  return [seenCount >= YOKAI_IDS.length ? INTRO_WITH_FULL_BYOBU : INTRO_WITH_SOME_FANS, ...INTRO_SCENES.slice(1)];
};

/** 刻の場面（刻の変わり目に出す） */
export const HOUR_SCENES: Readonly<Record<HourId, StoryScene>> = {
  boar: {
    id: 'hour-boar',
    text:
      '門の下に、火がならんで来る。人の火ではなかった。おれは柱のかげで、息をほそくした。',
  },
  rat: {
    id: 'hour-rat',
    text:
      '戸が細くあいて、手だけが出た。朱の包みをよこすと、手はすぐに引っこんだ。使いはすんだ。あとは、帰るだけだ。',
  },
  ox: {
    id: 'hour-ox',
    text:
      '橋は、ひとつしかない。朱の包みは、ふところでつめたかった。うしろで、足音がひとつ多い。',
  },
  tiger: {
    id: 'hour-tiger',
    text:
      '松の原をぬければ、絵所はすぐだ。東はまだ黒い。いちばんうしろの声が、いちばん近くで聞こえた。',
  },
};

/** 絵所の場面。屏風が from 扇に届いた夜の終わりに出す */
export type EdokoroScene = StoryScene & {
  readonly from: number;
  readonly title: string;
};

export const EDOKORO_SCENES: ReadonlyArray<EdokoroScene> = [
  {
    id: 'edokoro-3',
    from: 3,
    title: 'ちがう',
    text:
      '絵師は、おれの話を聞いて、まるをひとつ描いた。ちがう、とおれは言った。絵師は怒らなかった。もう一度言え、とだけ言った。おれは目をとじて、もう一度、辻に立った。',
  },
  {
    id: 'edokoro-6',
    from: 6,
    title: 'ほころび',
    text:
      'ばあさまが、襟のほころびを縫いなおした。どうしてまた行く、と聞く。まだ白いところがある、とおれは言った。ばあさまは糸をかんで切った。「白いままのほうが、いいものもある」',
  },
  {
    id: 'edokoro-9',
    from: 9,
    title: '筆',
    text:
      '絵師が、筆をよこした。字も習え、と言う。見た者がいなくなれば、形も消える。だから控えておけ、と。おれはかなで書いた。行は右へ左へ曲がった。絵師は、直さなかった。',
  },
  {
    id: 'edokoro-12',
    from: 12,
    title: '控え',
    text:
      '屏風から、白いところがなくなった。手もとには、下絵と、曲がった字の控えが残った。つないで巻いて、軸の芯に、紙をひとつ入れた。いつか、だれかがひらく。そいつも、だれが見たのかと聞くだろう。',
  },
];

/** 刻の告げ（体言止めで2語） */
export const HOUR_CALLS: Readonly<Record<HourId, string>> = {
  boar: '亥の刻。美福門の前。',
  rat: '子の刻。東洞院。',
  ox: '丑の刻。一条戻橋。',
  tiger: '寅の刻。宴の松原。',
};

/** 図鑑文（見覚えの直後と、屏風の扇を選んだときに出す） */
export const ZUKAN_NOTES: Readonly<Record<YokaiId, string>> = {
  oni:
    'いちばん前を歩いていた。青かった。まわりは、どちらへ一歩よっても息がかかるほど近かった。ふり返ったとき、おれは地べたを見ていた。顔は見ていない。',
  hi:
    'だれも持っていなかった。ふっと消えて、またついた。四つ角をまわって、同じところへもどって来る。そばに立つと、ほおが熱かった。灯だけが歩いていた。',
  kasa:
    '辻の角で、ひらいて、とじた。雨でもないのに。足音はしなかった。跳ねていたのかもしれない。前ばかり向いていた。足の数は覚えていない。',
  biwa:
    '四つの糸を張ったものが、列のなかを行った。音は右へも左へもこぼれた。ふた足はなれていても、腹にひびいた。前とうしろは静かだった。誰も弾いていないのに鳴った。',
  wa:
    '輪がひとつだけ、まっすぐ転がって来た。ごろごろという音は、ずっと先までとどいた。のぞくな、とばあさまは言っていた。おれは横で目をつぶった。見なかったから、ここにいる。',
  me:
    '小さいのが、帳面をかかえていた。目はひとつだった。こちらを向き、あちらを向き、ぐるりとまわった。向いたさきで筆がうごいた。こちらを控えていた。おれも控えた。',
  kubi:
    'からだは列のなかを歩いていた。首だけが横へのびた。のびて、ちぢんで、またのびた。いちばん長いときは、三歩さきまでとどいた。塀の上を顔だけが渡った。',
  kitsune:
    '装束をつけて、すまして歩いていた。まっすぐ横にいるあいだは、こちらを見なかった。ななめの四つのすみに、小さな火がともっていた。火の数を数えた。',
  neko:
    'まっすぐには来なかった。ふたつ進んで、ひとつ横へ跳んだ。前に立っていても、さわられなかった。尾はふたつに見えたが、暗かった。跳びかかって来たのは、たぶん猫だった。',
  okami:
    'ずっと後ろにいた。立ち止まると、向こうも止まる。腰をおろして声に出したら、ひと息ぶん待ってくれた。二度目は待たなかった。後ろにいた。',
  ten:
    '松の上に、なにかがいた。うごかなかった。すぐそばには、なにも落ちなかった。三歩はなれたところにだけ、ぱらぱらと小石が降った。空は晴れていた。誰も投げていない。',
  nue:
    'いちばん後ろから来た。ひょう、ひょう、と鳴いた。前からも横からも、同じ声がした。暗くて、形はひとつにつながらなかった。声だけを聞いた。名は、絵師にも分からないだろう。',
};

/** 屏風の決まり文句 */
export const ZUKAN_CREDO = '形は覚えた。名は、知らない。';

/** 見つかったときの、妖怪ごとの一言 */
export const CAUGHT_LINES: Readonly<Record<YokaiId, string>> = {
  oni: '青いものが、ふり返った。',
  hi: '消えていた灯が、足もとでついた。',
  kasa: 'ひらいた影が、目の前にあった。',
  biwa: '糸の音が、耳のすぐ横で鳴った。',
  wa: '輪の音が、まっすぐこちらへ来た。',
  me: 'ひとつの目が、こちらで止まった。',
  kubi: '顔が、横からのぞきこんだ。',
  kitsune: '火のひとつが、こちらを向いた。',
  neko: '跳んだ先に、おれがいた。',
  okami: '二度目は、待ってくれなかった。',
  ten: '小石が、頭の上に降った。',
  nue: '声が、すぐ後ろでした。',
};

/** 見つかったときの結びの1行 */
export const CAUGHT_CLOSING = 'その夜の話は、ここで途切れる。';

/** 結末（夜明けまで生き延びたとき。見覚えた数で3通り） */
export type EndingKind = 'few' | 'some' | 'many';

/** 結末が変わる、見覚えた数の境目（0〜3／4〜8／9〜12） */
export const ENDING_FROM = { some: 4, many: 9 } as const;

export const ENDINGS: Readonly<Record<EndingKind, string>> = {
  few:
    '東が赤くなった。それとも、襟が熱かったのか。行列は光に押されて、都の外へこぼれていった。朱を抱えて戻ると、絵師は名を聞かなかった。形を言え、とだけ言った。おれは口をあけて、とじた。地べたばかり見ていた。絵師は筆をおいて、白いままの屏風を長いこと見ていた。',
  some:
    '東が赤くなった。それとも、襟が熱かったのか。行列は光に押されて、都の外へこぼれていった。朱を抱えて戻ると、絵師は名を聞かなかった。形を言え、とだけ言った。おれは覚えているぶんだけ話した。あいだは抜けていた。絵師は黙って、ところどころに空きをのこして描いた。',
  many:
    '東が赤くなった。それとも、襟が熱かったのか。行列は光に押されて、都の外へこぼれていった。朱を抱えて戻ると、絵師は名を聞かなかった。形を言え、とだけ言った。先に立っていたのは青いもの。火を持たない灯。開いて閉じる影。おれは覚えた順に話した。絵師は黙って、いちばん右に、青い鬼を描いた。',
};

export const endingKindOf = (memorizedCount: number): EndingKind =>
  memorizedCount >= ENDING_FROM.many ? 'many' : memorizedCount >= ENDING_FROM.some ? 'some' : 'few';

/** 屏風が十二扇そろっている人の few の結末。「白いままの屏風」と食い違わないよう、最後の1文だけを替える */
export const ENDING_FEW_WITH_FULL_BYOBU = ENDINGS.few.replace(
  '絵師は筆をおいて、白いままの屏風を長いこと見ていた。',
  '絵師は筆をおいて、おれの顔を長いこと見ていた。'
);

/**
 * 9体以上を見覚えて、鬼を見覚えていない夜の結末。鬼の扇は白いままなので、青い鬼を描いたとは言わない。
 * 火と傘も、見覚えたとは限らないので、名指ししない
 */
export const ENDING_MANY_WITHOUT_ONI = ENDINGS.many
  .replace(
    '先に立っていたのは青いもの。火を持たない灯。開いて閉じる影。おれは覚えた順に話した。',
    '先に立っていたものの形は、言えなかった。おれは、ほかを覚えた順に話した。'
  )
  .replace('いちばん右に、青い鬼を描いた。', 'いちばん右に空きをのこして描いた。');

/** 9体以上の結末のうち、特定の妖怪の形を言うところ。見覚えていない夜は、言わない（鬼は ENDING_MANY_WITHOUT_ONI） */
const SPOKEN_SHAPES: ReadonlyArray<readonly [YokaiId, string]> = [
  ['hi', '火を持たない灯。'],
  ['kasa', '開いて閉じる影。'],
];

const manyTextOf = (memorized: ReadonlyArray<YokaiId>): string =>
  SPOKEN_SHAPES.reduce((text, [yokai, phrase]) => (memorized.includes(yokai) ? text : text.replace(phrase, '')), ENDINGS.many);

export type Ending = {
  readonly kind: EndingKind;
  readonly text: string;
  /** 結末の絵。白い屏風の絵は、屏風がそろっている人には出さない（undefined）。青い鬼の絵は、鬼を見覚えた夜にだけ出す */
  readonly picture: EndingKind | undefined;
};

/** memorized は今夜見覚えた妖怪、seenCount は屏風に入っている扇の数（今夜のぶんを含む） */
export const endingOf = (memorized: ReadonlyArray<YokaiId>, seenCount: number): Ending => {
  const kind = endingKindOf(memorized.length);
  if (kind === 'few' && seenCount >= YOKAI_IDS.length) return { kind, text: ENDING_FEW_WITH_FULL_BYOBU, picture: undefined };
  // 空きをのこした屏風の絵（some）は、右の扇が白い
  if (kind === 'many' && !memorized.includes('oni')) return { kind, text: ENDING_MANY_WITHOUT_ONI, picture: 'some' };
  return { kind, text: kind === 'many' ? manyTextOf(memorized) : ENDINGS[kind], picture: kind };
};
