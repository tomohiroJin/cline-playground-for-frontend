/**
 * ストーリーの本文
 *
 * プロローグ・層の合間・評価別の報告。結末の本文は endings.ts、三人が壁に刻んだ記録は survey-records.ts。
 * 筋と人物の設計は .docs/ipne-20270101-02/story.md。
 */
import { EpilogueText, RatingValue } from '../types/game-state';
import { StageNumber, StoryScene, StorySceneSlide } from '../types/stage';
import { getEnding } from './endings';
import { SURVEY_RECORDS } from './survey-records';

const PROLOGUE_STORY: StoryScene = {
  id: 'story_0',
  slides: [
    {
      title: '四人目の席',
      imageKey: 'crew',
      lines: [
        '調査隊は四人だった。隊長の久世。機材を担ぐ三雲。耳のいい早見。そして、あなた。',
        '迷宮が現れて二十時間。久世は、あなたを外に残し、三人で入ると決めた。',
        '「外で聞く人間がいなければ、調査にならない。留守を頼む」',
        '荷台の席には、あなたの手袋だけが残った。',
      ],
    },
    {
      title: '雑音',
      imageKey: 'radio',
      lines: [
        '三人が入ると、入口は閉じた。',
        'それから五十時間、無線は雑音しか返さなかった。',
        '二度だけ、久世の声が通った。',
        '「核は五つ――順に――」',
        '「入口に、札を掛けてくれ。文面は――」',
      ],
    },
    {
      title: '札',
      imageKey: 'sign',
      lines: [
        '言われたとおりに札を掛けた。『調査中につき脱出不能』。',
        'だれもが、近づくなという警告だと思った。',
        'だが久世は、無駄な言葉を使わない人だ。なぜ「調査中」と書かせたのか。',
        '出現から七十二時間。あなたは、自分の掛けた札をくぐった。',
      ],
    },
    {
      title: '閉じた入口',
      imageKey: 'inside',
      lines: [
        '背後で石が動く。外の光が糸のように細くなり、消えた。',
        '灯りを上げると、壁に小刀の跡があった。久世の字だ。',
        '歩くたびに道が変わるこの迷宮で、壁に刻んだ文字だけは消えないらしい。',
        '三人の記録をたどれ。その先に、三人がいる。',
      ],
    },
  ],
};

/** 層の合間の場面。fromRecords の場面は、その層の記録をすべて読んだときだけ見られる */
const STAGE_SLIDES: Record<StageNumber, readonly StorySceneSlide[]> = {
  1: [
    {
      title: '三本の線',
      imageKey: 'carve',
      fromRecords: true,
      lines: [
        '久世が刻み、三雲が見張り、早見が耳を澄ます。',
        '「四人で来たかったですね」と早見が言う。',
        '「外で待つのが、いちばんつらい役だ」と三雲が返す。',
        '久世は黙って、壁に線を三本引いた。ここに三人いた、という印だ。',
        '石のすき間の光が、三人の声に合わせて揺れていた。',
      ],
    },
    {
      title: '四本目の線',
      imageKey: 'marks',
      lines: [
        '一つ目の扉が開くと、壁の光も引いていった。',
        '扉の脇に、短い線が三本並んでいる。久世が人数を数えるときの癖だ。',
        'その隣に、四本目があった。',
        '小刀の跡ではない。石が、内側からひとりでに裂けている。',
        '――迷宮が、あなたを数えている。',
      ],
    },
  ],
  2: [
    {
      title: '曲がり角の声',
      imageKey: 'voice',
      lines: [
        '二つ目の扉を抜けた、その直後だった。',
        '「こっちです、こっち」。早見の声だ。曲がり角で、片手が上がる。',
        '駆け寄ろうとして、足が止まった。出発の朝と同じ上げ方。同じ間。同じ息つぎ。',
        '灯りを向けると、それは石に戻って崩れた。',
        '迷宮は、早見を覚えている。',
      ],
    },
    {
      title: '覚えられた声',
      imageKey: 'voices',
      fromRecords: true,
      lines: [
        '壁に耳を当てると、三人の声が重なって聞こえた。',
        '笑う声。道を言い争う声。あなたの名を呼ぶ声。',
        '獲物を誘うだけの罠なら、こんな声まで覚える必要はない。',
        '早見の声は、こう言って途切れた。',
        '「この壁、ずっと僕らの話を聞いてます」',
      ],
    },
  ],
  3: [
    {
      title: '壁の向こう',
      imageKey: 'divide',
      fromRecords: true,
      lines: [
        '足を痛めた三雲を、久世は置いていかなかった。',
        '三雲が記録装置を押しつけたすぐあと、二人の間に壁が伸びた。',
        '「行ってくれ、隊長。書き残すのは、あんたの仕事だ」',
        '壁が閉じきるまで、三雲は笑っていた。',
      ],
    },
    {
      title: '三度',
      imageKey: 'knock',
      lines: [
        '三つ目の扉が閉じ、迷宮から音が消えた。',
        'あなたは壁を三度叩いた。隊で決めた「進め」の合図だ。',
        '返事はない。手を離しかけたとき、壁が震えた。',
        '一度。二度。三度。',
        'まねた音か、三雲か。確かめるには、進むしかない。',
      ],
    },
  ],
  4: [
    {
      title: '脈',
      imageKey: 'heart',
      lines: [
        '四つ目の扉の先で、壁が透けた。',
        '光の筋が根のように縦穴を下り、一点へ集まっていく。',
        '声も、足音も、刻んだ文字も、すべてがそこへ運ばれている。',
        '人を閉じこめるための迷宮ではない。',
        'これは、何かを知ろうとする器官だ。',
      ],
    },
    {
      title: '四つの席',
      imageKey: 'replica',
      fromRecords: true,
      lines: [
        '石室に、石の車があった。三人を乗せてきた、あの車だ。',
        '車輪はゆがみ、幌のひだは岩の層になっている。話に聞いただけのものを、懸命に形にしたように。',
        '席は四つ。手前の一つに、石の手袋が置かれていた。',
        '三人はここで、あなたの話をしたのだ。',
        '迷宮はそれを聞き、四人目の席を用意して待っていた。',
      ],
    },
  ],
  5: [
    {
      title: '調査中',
      imageKey: 'core',
      lines: [
        '最深部。核は、大きな瞳のように浮かんでいた。',
        '突然この世に落ちてきたものが、ここはどこで、お前は何者かと、触れるものすべてに尋ねている。',
        '分からないから、放さない。',
        '調査中につき、脱出不能。',
        '札に書かれていたのは、迷宮のほうの事情だった。',
      ],
    },
  ],
};

/** 速さの評価ごとの報告（物語の結末とは独立） */
const ENDING_EPILOGUES: Record<RatingValue, EpilogueText> = {
  s: {
    title: '伝説の調査記録',
    text: '迷宮が形を変えるより早く、あなたは五つの層を駆け抜けた。',
    paragraphs: [
      '迷宮が形を変えるより早く、あなたは五つの層を駆け抜けた。',
      '記録を見た解析班は、時計の故障を疑ったという。',
    ],
  },
  a: {
    title: '優秀な調査報告',
    text: '迷いのない足取りで、五つの層を抜けた。',
    paragraphs: ['迷いのない足取りで、五つの層を抜けた。', 'この経路図は、あとに続く調査の手本になる。'],
  },
  b: {
    title: '堅実な踏破記録',
    text: '一層ずつ確かめながら、五つの層を抜けた。',
    paragraphs: ['一層ずつ確かめながら、五つの層を抜けた。', '急がなかった分だけ、記録は確かだ。'],
  },
  c: {
    title: '粘り強い調査記録',
    text: '何度も足を止め、それでも引き返さなかった。',
    paragraphs: ['何度も足を止め、それでも引き返さなかった。', '記録装置の電池は、残りわずかだった。'],
  },
  d: {
    title: '長い長い調査記録',
    text: '外では、だれもがあきらめかけていた。',
    paragraphs: ['外では、だれもがあきらめかけていた。', '時間はかかった。だが、あなたは最後まで歩いた。'],
  },
};

export const getPrologueStory = (): StoryScene => PROLOGUE_STORY;

/**
 * 層を抜けたあとの物語。これまでに読んだ記録（knownRecords）によって、見られる場面と結末が変わる
 */
export const getStageStory = (stage: StageNumber, knownRecords: readonly string[]): StoryScene => {
  const records = SURVEY_RECORDS.filter(record => record.stage === stage);
  const read = records.filter(({ id }) => knownRecords.includes(id)).length;
  const isComplete = read === records.length;
  const slides = STAGE_SLIDES[stage].filter(({ fromRecords }) => isComplete || !fromRecords);
  if (stage === 5) return { id: 'story_5', slides: [...slides, ...getEnding(knownRecords.length).slides] };
  return {
    id: `story_${stage}`,
    slides,
    note: isComplete ? undefined : `この層の記録 ${read}/${records.length}。すべて読むと、三人に何があったかが見える。読んだ記録は、次の挑戦にも残る`,
  };
};

export const getEndingEpilogue = (rating: RatingValue): EpilogueText => ENDING_EPILOGUES[rating];

/** ステージ報酬の選択肢 */
export const STAGE_REWARD_CHOICES = [
  {
    type: 'max_hp' as const,
    label: '最大HP強化',
    effect: '最大HP +5・現在HP +5',
    description: '探索の経験が生命力を高めた',
  },
  {
    type: 'attack_power' as const,
    label: '攻撃力強化',
    effect: '攻撃力 +1',
    description: '戦闘の記憶が攻撃を鋭くした',
  },
  {
    type: 'attack_range' as const,
    label: '攻撃距離強化',
    effect: '攻撃距離 +1',
    description: '間合いの感覚が研ぎ澄まされた',
  },
  {
    type: 'move_speed' as const,
    label: '移動速度強化',
    effect: '移動速度 +1',
    description: '足運びが迷宮に適応した',
  },
  {
    type: 'attack_speed' as const,
    label: '攻撃速度強化',
    effect: '攻撃速度 +10%',
    description: '反応速度が一段上がった',
  },
  {
    type: 'heal_bonus' as const,
    label: '回復量強化',
    effect: '回復量 +1',
    description: '回復の効率が改善された',
  },
] as const;
