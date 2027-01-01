/**
 * 物語の結末
 *
 * 三人の調査記録を何件読んだかで決まる。速さの評価（S〜D）とは独立している。
 */
import { StorySceneSlide } from '../types/stage';

export interface StoryEnding {
  id: 'sign' | 'lights' | 'dawn';
  name: string;
  /** この結末に届く調査記録の件数 */
  minRecords: number;
  slides: readonly StorySceneSlide[];
}

/** 届きやすい順 */
export const ENDINGS: readonly StoryEnding[] = [
  {
    id: 'sign',
    name: '札',
    minRecords: 0,
    slides: [
      {
        title: '札',
        imageKey: 'end_sign',
        lines: [
          'あなたは最後の核を止めた。光が消え、迷宮はただの石になった。',
          '入口が崩れ、朝の光が差す。どこを探しても、三人はいなかった。',
          '報告書には「生還者一名」とある。',
          '札を外そうとして、手が止まる。調査は、終わったのか。',
          '壁には、読まずに通り過ぎた文字が残っていた。',
        ],
      },
    ],
  },
  {
    id: 'lights',
    name: '三つの灯り',
    minRecords: 5,
    slides: [
      {
        title: '三つの灯り',
        imageKey: 'end_lights',
        lines: [
          'あなたは最後の核に手を掛けた。止めれば、出られる。',
          '光が消えるまぎわ、壁の奥に小さな灯りが見えた。三つ、並んでいる。',
          '三人は生きている。迷宮は、調べ終えないものを手放さず、奥にしまっていたのだ。',
          '伸ばした手の先で、壁が閉じた。',
          '何を聞かせれば、あれは満足したのか。答えは、読み残した壁にある。',
        ],
      },
    ],
  },
  {
    id: 'dawn',
    name: '四人目の席',
    minRecords: 15,
    slides: [
      {
        title: '読み聞かせ',
        imageKey: 'end_read',
        lines: [
          'あなたは、核を止めなかった。床に座り、手帳を開いた。',
          '写し取った十五の記録を、はじめから声に出して読む。',
          '戻らない仲間の名を壁に刻んだこと。足を痛めた相棒を、置いていかなかったこと。',
          '人間とは何か。その答えは、とうに壁に刻まれていた。読んで聞かせる者が、いなかっただけだ。',
          '最後の一行を読み終える。「――以上で、調査を終わります」',
        ],
      },
      {
        title: '頁がひらく',
        imageKey: 'end_open',
        lines: [
          '壁が、頁をめくるように開いていく。',
          '光の中に、三人がいた。肩を貸し合い、まぶしそうに目を細めている。',
          '早見が片手を上げた。あの朝とは少し違う、くたびれた上げ方だった。',
          '「遅いですよ」',
          '今度は、本物だ。',
        ],
      },
      {
        title: '四人目の席',
        imageKey: 'end_dawn',
        lines: [
          '帰りの車で、久世はすぐに眠った。三雲は調子の外れた歌をうたい、早見はしゃべり続けた。',
          '荷台の席は、四つとも埋まっている。',
          '遠ざかる迷宮で、光が三度またたいた。「進め」の合図だ。',
          '札は、裏返して掛けてきた。',
          '『調査終了。またいつか』',
        ],
      },
    ],
  },
];

/** 読んだ記録の件数で決まる結末 */
export const getEnding = (recordCount: number): StoryEnding =>
  ENDINGS.filter(({ minRecords }) => recordCount >= minRecords).at(-1) ?? ENDINGS[0];

/** 次の結末に届くまでの残り件数。最後の結末なら undefined */
export const getRecordsToNextEnding = (recordCount: number): number | undefined => {
  const next = ENDINGS.find(({ minRecords }) => minRecords > recordCount);
  return next && next.minRecords - recordCount;
};
