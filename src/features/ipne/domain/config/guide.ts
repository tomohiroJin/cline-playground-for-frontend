/**
 * 遊び方の説明文（初回のチュートリアルとヘルプで共用する）
 */

/** 鍵とゴールのルール */
export const KEY_RULES = [
  'ゴール（緑色のタイル）は、鍵がないと開きません。鍵はステージごとに必要です。',
  '鍵の入手方法は2つ。迷宮のどこかに1つ落ちている鍵を拾うか、ゴールの部屋にいるボスを倒します。',
] as const;

export interface TutorialStep {
  title: string;
  lines: readonly string[];
}

/** 初回プレイで見せるチュートリアル */
export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    title: '動く・攻撃する',
    lines: [
      '移動は WASD・矢印キー、または画面の ▲◀▼▶。',
      '攻撃は Space、または ATK ボタン。向いている方向を攻撃します。',
      '攻撃を押したまま方向を入れると、その場で向きだけが変わります。',
    ],
  },
  { title: 'ゴールには鍵が要る', lines: KEY_RULES },
  {
    title: '強くなる・ひと休みする',
    lines: [
      '敵を倒してレベルが上がると、右上の「★ 強化」で3つの候補から1つ選べます。',
      '❚❚ ボタンか Esc キーで一時停止、H でヘルプ。',
      '強化の選択・ヘルプ・一時停止の間は、敵も経過時間も止まります。',
    ],
  },
];
