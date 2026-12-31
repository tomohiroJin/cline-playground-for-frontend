/** 今夜の気配。始めるたびに1つ引く。どれも、助かる面と困る面を1つずつ持つ */
import type { Difficulty } from './types';

export interface Omen {
  readonly name: string;
  readonly text: string;
  /** 影が見つける距離の倍率 */
  readonly sight: number;
  /** 霧の濃さの倍率（見た目） */
  readonly fog: number;
  /** 小石・鈴・罠の音が届く距離の倍率 */
  readonly noise: number;
  /** 鍵が鳴り続ける時間の倍率 */
  readonly keyNoise: number;
  /** ？箱の数の増減と、罠の割合 */
  readonly boxes: number;
  readonly trapRate: number;
  /** 隠れ場所と、床の道具の数の増減 */
  readonly spots: number;
  readonly tools: number;
  /** 1本目の鍵から、隠れ場所を覗かれるか */
  readonly peeksFirst: boolean;
  /** やり過ごしの見返り（得点と、最後の目覚めの遅れ）の倍率 */
  readonly evade: number;
}

const QUIET: Omen = {
  name: '静かな夜', text: '何も、起きていない。',
  sight: 1, fog: 1, noise: 1, keyNoise: 1, boxes: 0, trapRate: 0.4, spots: 0, tools: 0, peeksFirst: false, evade: 1,
};

export const OMENS = {
  quiet: QUIET,
  fog: { ...QUIET, name: '霧の夜', text: '影の目は鈍いが、遠くが見えない', sight: 0.6, fog: 1.9 },
  echo: { ...QUIET, name: '響く夜', text: '小石や鈴は届くが、鍵も長く鳴る', noise: 1.5, keyNoise: 1.5 },
  gift: { ...QUIET, name: '贈り物の夜', text: '？箱が多いが、罠も多い', boxes: 3, trapRate: 0.55 },
  restless: { ...QUIET, name: '眠らぬ夜', text: '影は光を疑うが、見返りも大きい', peeksFirst: true, evade: 1.8 },
  dim: { ...QUIET, name: '灯の乏しい夜', text: '青い光は少ないが、道具は多い', spots: -2, tools: 2 },
} as const satisfies Record<string, Omen>;

export type OmenId = keyof typeof OMENS;

/** 初級では、覚える途中の人を驚かせる「眠らぬ夜」を引かない */
const DRAWS: Record<Difficulty, readonly OmenId[]> = {
  EASY: ['fog', 'echo', 'gift', 'dim'],
  NORMAL: ['fog', 'echo', 'gift', 'restless', 'dim'],
  HARD: ['fog', 'echo', 'gift', 'restless', 'dim'],
};

export const drawOmen = (difficulty: Difficulty, randomFn: () => number): OmenId => {
  const draws = DRAWS[difficulty];
  return draws[Math.floor(randomFn() * draws.length)];
};
