/**
 * 屏風の白い扇の手がかり（ばあさまの言葉）。会える刻と、歌が要るかどうかだけを言い、名前と絵は伏せる。
 * 内容は、盤面作りの決まり（generate.ts）と危険マスの形（yokai.ts）から確かめたもの（hints.test.ts）:
 *  - hours は、ふだんの夜でも大行列の夜でも、必ず出る刻。ほかの刻にも出ることがある
 *    （寅の刻の行列は選ばれたものだけ。大行列では、次の刻から出るはずのものが、ひと足早く出る）ので、「だけ」とは言わない
 *  - song の always は、上下左右の隣がいつも危険なもの。sometimes は、列の並びしだいで、歌なしでは寄れない夜があるもの
 */
import { HOUR_IDS } from './rules';
import type { HourId } from './rules';
import { YOKAI_IDS } from './yokai';
import type { YokaiId } from './yokai';

/** 形を覚えるのに、酔ったふりの歌が要るか */
export type SongNeed = 'always' | 'sometimes' | 'never';

export type FanHint = {
  /** 必ず会える刻 */
  readonly hours: ReadonlyArray<HourId>;
  readonly song: SongNeed;
  readonly text: string;
};

export const FAN_HINTS: Readonly<Record<YokaiId, FanHint>> = {
  oni: {
    hours: ['boar', 'rat', 'ox'],
    song: 'always',
    text: '「亥の刻から丑の刻まで、かならず来る。いちばん前を行くものだ。まわりじゅうに気をくばっている。歌わねば、寄れない」',
  },
  hi: {
    hours: ['rat'],
    song: 'always',
    text: '「子の刻に出る。列にはまじらず、四つ角をまわって、ついたり消えたりする。歌わねば、寄れない」',
  },
  kasa: {
    hours: ['boar', 'rat', 'ox'],
    song: 'never',
    text: '「亥の刻から丑の刻まで、かならず来る。前ばかり見ている。よこに立てば、歌はなくても寄れる」',
  },
  biwa: {
    hours: ['tiger'],
    song: 'sometimes',
    text: '「寅の刻には、かならず来る。音を左右へこぼす。寄るなら、前かうしろだ。すきまがなくて、歌のいる夜もある」',
  },
  wa: {
    hours: ['rat', 'ox'],
    song: 'never',
    text: '「子の刻と丑の刻には、かならず来る。まっすぐ、ずっと先まで駆ける。前にさえ立たねば、歌はなくても寄れる」',
  },
  me: {
    hours: ['boar', 'rat', 'ox'],
    song: 'never',
    text: '「亥の刻から丑の刻まで、かならず来る。ひと足ごとに、右まわりで向きを変える。見ていないほうからなら、歌はなくても寄れる」',
  },
  kubi: {
    hours: ['ox'],
    song: 'sometimes',
    text: '「丑の刻には、かならず来る。行く手の左へだけ、のびてちぢむ。右から寄ればいい。それでも、歌のいる夜もある」',
  },
  kitsune: {
    hours: ['boar', 'rat', 'ox'],
    song: 'never',
    text: '「亥の刻から丑の刻まで、かならず来る。あぶないのは、ななめの四つのすみだけだ。まっすぐよこに立てば、歌はなくても寄れる」',
  },
  neko: {
    hours: ['tiger'],
    song: 'sometimes',
    text: '「寅の刻には、かならず来る。ふたつ進んで、ひとつ横へ跳ぶ。すぐそばは見ていない。それでも、歌のいる夜もある」',
  },
  okami: {
    hours: ['ox'],
    song: 'never',
    text: '「丑の刻に出る。ずっとあとをついて来る。一度休めば、すぐそばまで来る。二度つづけては休むな。歌はなくても寄れる」',
  },
  ten: {
    hours: ['tiger'],
    song: 'sometimes',
    text: '「寅の刻に出る。高いところにいて、うごかない。あぶないのは、三歩はなれたところだ。それでも、歌のいる夜もある」',
  },
  nue: {
    hours: ['tiger'],
    song: 'always',
    text: '「寅の刻には、かならず来る。いちばんうしろから来るものだ。前にもよこにも気をくばっている。歌わねば、寄れない」',
  },
};

/** 初めての夜に、盤面のすぐ上へ出す1行 */
export const FIRST_NIGHT_GUIDE = '隣で手を終えると、形を覚える。鬼には歌がないと寄れない';

const SONG_ORDER: ReadonlyArray<SongNeed> = ['never', 'sometimes', 'always'];

/** 次の夜の当て: まだ白い扇のうち、歌の要らない、早い刻に来るもの。同じなら名簿の順。そろっていれば undefined */
export const nextAimOf = (seen: ReadonlyArray<YokaiId>): YokaiId | undefined => {
  const rank = (yokai: YokaiId): number =>
    SONG_ORDER.indexOf(FAN_HINTS[yokai].song) * HOUR_IDS.length + HOUR_IDS.indexOf(FAN_HINTS[yokai].hours[0]);
  return YOKAI_IDS.filter((yokai) => !seen.includes(yokai)).sort((a, b) => rank(a) - rank(b))[0];
};
