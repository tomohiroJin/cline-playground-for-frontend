/**
 * 遊び方の説明文（初回のチュートリアルとヘルプで共用する）
 */

import { GAME_BALANCE } from './game-balance';

const { focus } = GAME_BALANCE;

/** 鍵とゴールのルール */
export const KEY_RULES = [
  'ゴール（緑色のタイル）は、鍵がないと開きません。鍵はステージごとに必要です。',
  '鍵の入手方法は2つ。迷宮のどこかに1つ落ちている鍵を拾うか、ゴールの部屋にいるボスを倒します。',
] as const;

/** 敵の攻撃の避け方 */
export const DODGE_RULES = [
  '敵は攻撃の前に構えます。床の赤いマスは、その攻撃が当たる場所です。',
  '構えの間に赤いマスから出れば空振りします。壁の向こうには届きません。',
  'ボスは硬く、殴り合うと先に倒れます。赤いマスが濃くなった瞬間に回避し、ひるんだところを攻めましょう。',
] as const;

/** 回避・見切り・職業技 */
export const ACTION_RULES = [
  '回避（Shift／Q、または「回避」ボタン）は、押している方向へ素早く動きます。敵をすり抜け、その間は攻撃を受けません。',
  `攻撃が当たる直前に回避すると「見切り」。相手がしばらくひるみ、その間の攻撃は${focus.damageMultiplier.warrior}倍（盗賊は${focus.damageMultiplier.thief}倍）になります。`,
  '気力は、攻撃を当てる・倒す・見切るとたまります。満タンになったら、E か「技」ボタンで職業の技を1回出せます。',
] as const;

/** 調査地点 */
export const SURVEY_RULES = [
  '光る石碑の隣に立つと、調査が進みます。離れても、進んだ分は残ります。',
  '調べ始めると警報が鳴り、近くに敵が現れます。倒しながらでも、先に片づけてからでもかまいません。',
  '終えると先に入った三人の記録が読め、強化を1回選べます。その層の3つをすべて終えると HP が全回復します。調べずに進むこともできます。',
] as const;

/** 地図の読み方 */
export const MAP_RULES = [
  '地図の縁の矢印は、開始位置から見た鍵（黄のひし形）とボス（赤い冠）のおおよその方角です。',
  '一度見た鍵・ボス・回復薬（緑の十字）・調査地点（水色の六角形）は、離れても地図に残ります。',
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
  { title: '構えを見て避ける', lines: DODGE_RULES },
  { title: '回避・見切り・技', lines: ACTION_RULES },
  { title: '調査地点を調べる', lines: SURVEY_RULES },
  { title: '地図の手がかりを読む', lines: MAP_RULES },
  {
    title: '強くなる・ひと休みする',
    lines: [
      '敵を倒してレベルが上がると、右上の「★ 強化」で3つの候補から1つ選べます。',
      '❚❚ ボタンか Esc キーで一時停止、H でヘルプ。',
      '強化の選択・ヘルプ・一時停止の間は、敵も経過時間も止まります。',
    ],
  },
];
