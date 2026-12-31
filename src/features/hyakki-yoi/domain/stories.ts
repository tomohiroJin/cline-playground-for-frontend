/**
 * 物語の場面のデータ。導入・幕間・結末と、写し手が最後に残す控え。
 * 本文は .docs/hyakki-20261225-01/story-brushup.md 2章のとおり。画面では書き換えない。
 */

/** 場面の絵の名前。ファイルとの対応は presentation/images.ts */
export type SceneImageId =
  | 'scene-kura'
  | 'scene-hikae'
  | 'scene-toi'
  | 'scene-yohaku'
  | 'scene-shi'
  | 'scene-kodomo'
  | 'scene-asahi'
  | 'scene-shihen'
  | 'scene-okibumi';

export type Scene = {
  readonly image: SceneImageId;
  /** 絵の代わりの文 */
  readonly alt: string;
  readonly text: string;
};

export type InterludeId = 'yohaku' | 'shi' | 'kodomo';

export type Interlude = {
  readonly id: InterludeId;
  readonly title: string;
  /** 写した数がこの数になったときに出す */
  readonly solvedCount: number;
  /** 本文がその絵の話をしている妖怪の id。写し終えるまで、幕間を出さない */
  readonly subjectId?: string;
  readonly scene: Scene;
};

export type OwnNoteId = 'as-seen' | 'added' | 'watched';

export type OwnNote = {
  readonly id: OwnNoteId;
  readonly text: string;
};

export const INTRO_SCENES: ReadonlyArray<Scene> = [
  {
    image: 'scene-kura',
    alt: '薄暗い蔵の中。老いた絵師が、虫に喰われた絵巻を若い弟子に渡している。',
    text: '煤払いの朝、師は蔵の奥から一巻を出した。紙は虫に喰われ、ところどころ絵が抜けている。「元日の火で焚く。捨てる前に、写せ」',
  },
  {
    image: 'scene-hikae',
    alt: '弟子の手が古い絵巻を広げている。まん中は絵が抜け、薄い山と霞だけが残る。ふちには虫喰いの穴、余白には癖の違う走り書きがいくつもある。',
    text: '詞はひとつも無い。あるのは、昔の写し手たちが余白に書き散らした短い控えだけだ。字の癖は、どれも違う。その控えまで虫に喰われて、半分しか読めない。',
  },
  {
    image: 'scene-toi',
    alt: '白い紙を前にした弟子が、戸口の師を見上げてたずねている。',
    text: '「これは、誰が見たものですか」。師は首を振った。「わしも、師にそう聞いた。写せば分かる、と言われた」。右から左へ。先に立つものから、最後に来るものへ。筆を洗い、一つめの欠けに向かう。',
  },
];

/** 幕間。写した数の少ない順 */
export const INTERLUDES: ReadonlyArray<Interlude> = [
  {
    id: 'yohaku',
    title: '余白の手',
    solvedCount: 3,
    scene: {
      image: 'scene-yohaku',
      alt: '机に並べた三枚の古い紙切れを、師が指さし、弟子がのぞき込んでいる。隅に古い傘が立てかけてある。',
      text: '三つの控えを並べてみた。細い字、太い字、墨の薄い字。みな、手が違う。「何度も写された巻だ」と師が言う。「傘の足は、途中の誰かが描き足したのだろう。写し手は、自分の見たものを、つい混ぜる」。では、もとの傘は、どんな姿だったのか。',
    },
  },
  {
    id: 'shi',
    title: '師の字',
    solvedCount: 7,
    scene: {
      image: 'scene-shi',
      alt: '夜の仕事場。燭を持った師が、床に広げた尾の二本ある猫の絵を見つめている。後ろに弟子がいて、壁に師の大きな影が映っている。',
      text: '夜、師が燭を持って来た。七つめの絵を、長いこと見ている。「わしも若い頃、ここまで写した」。この先は、手をつけていないという。「見ているつもりが、見られている気がしてな」。燭を置いて、師は出て行った。残りは五つ。紙は、ここから大きくなる。',
    },
  },
  {
    id: 'kodomo',
    title: '曲がった行',
    solvedCount: 10,
    subjectId: 'okuriokami',
    scene: {
      image: 'scene-kodomo',
      alt: '狼の絵の紙を指でそっとはがすと、下から、曲がった墨の跡のある古い紙が出てくる。',
      text: '狼の絵の裏に、墨がにじんでいた。紙がもう一枚、重なっている。そっとはがすと、いちばん古い控えが出た。大きな字で、かなばかり。行は右へ左へ曲がっている。「かほは みてゐない」。字を習いたての、子供の手だ。この巻のはじめにいたのは、絵師ではないのか。',
    },
  },
];

export const ENDING_SCENES: ReadonlyArray<Scene> = [
  {
    image: 'scene-asahi',
    alt: '障子から朝の光が差し、写し終えた絵巻の、鵺の先の余白に、朱の円がひとつ置かれている。',
    text: '十二がそろった。巻末の余白だけが白い。師の控えには、こうある。「朝の日と書く者あり、守りの火と書く者あり。見た方を描け」。障子が白んでくる。元日の朝だ。朱を溶き、円をひとつ置く。',
  },
  {
    image: 'scene-shihen',
    alt: '巻物の軸のそばの畳に、小さな古い紙が落ちている。弟子が、そっと手をのばしている。',
    text: '巻き直そうとして、軸の芯から小さな紙が落ちた。古い字で、ただ一行。「辻にて見し形、ここに控ふ」。誰が見たのかは、書いていない。ただ、行が少し曲がっている。狼の裏にあった、あの子供の字と、同じ曲がり方だった。',
  },
  {
    image: 'scene-okibumi',
    alt: '虫に喰われた古い巻と白い新しい巻が、ひとつの箱に並んでいる。そばで師が目を細め、弟子が小さな紙に筆を入れている。',
    text: '師は、古い巻を火にくべなかった。「二本とも、しまっておけ」。新しい巻の余白が、ひとつ残っている。次に写す者のために、控えを残す。',
  },
];

/** 結末で選ぶ、自分の控え */
export const OWN_NOTES: ReadonlyArray<OwnNote> = [
  { id: 'as-seen', text: '見たとおりに写した' },
  { id: 'added', text: 'ひとつだけ、描き足した' },
  { id: 'watched', text: 'まだ、見られている' },
];

/** 控えを選んだ後の一行 */
export const OWN_NOTE_AFTER_TEXT = 'いつか、この字を読む者がいる。その者も、きっと同じことを聞く。';

export const findInterlude = (id: InterludeId): Interlude | undefined => INTERLUDES.find((interlude) => interlude.id === id);

export const findOwnNote = (id: OwnNoteId | undefined): OwnNote | undefined => OWN_NOTES.find((note) => note.id === id);

export const isInterludeId = (value: unknown): value is InterludeId => INTERLUDES.some(({ id }) => id === value);

export const isOwnNoteId = (value: unknown): value is OwnNoteId => OWN_NOTES.some(({ id }) => id === value);

/** 幕間を出すかどうかを決める、写しの進み具合 */
export type StoryProgress = {
  /** 写し終えた数 */
  readonly solvedCount: number;
  /** いま写し終えて、絵を見せている問題の id */
  readonly currentId: string | undefined;
  readonly isSolved: (yokaiId: string) => boolean;
};

const isReached = ({ solvedCount, subjectId }: Interlude, progress: StoryProgress): boolean =>
  progress.solvedCount >= solvedCount && (subjectId === undefined || progress.isSolved(subjectId));

/** 読み返せる幕間。写した数が、その幕間の数に届いているものと、もう読んだもの */
export const listReadableInterludes = (
  progress: StoryProgress,
  seen: ReadonlyArray<InterludeId>,
): ReadonlyArray<Interlude> => INTERLUDES.filter((interlude) => isReached(interlude, progress) || seen.includes(interlude.id));

/**
 * 「次へ」の前に出す幕間。写した数がちょうど届いていて、まだ見ていないもの。数を超えていれば出さない。
 * 本文がその絵の話をしている幕間は、数に届いてもその絵がまだなら待ち、その絵を写し終えたところで出す
 * （前の順番の保存では、狼が十一体め以降になることがある）。
 */
export const findDueInterlude = (progress: StoryProgress, seen: ReadonlyArray<InterludeId>): Interlude | undefined =>
  INTERLUDES.find(
    (interlude) =>
      isReached(interlude, progress) &&
      !seen.includes(interlude.id) &&
      (progress.solvedCount === interlude.solvedCount ||
        (interlude.subjectId !== undefined && progress.currentId === interlude.subjectId)),
  );
