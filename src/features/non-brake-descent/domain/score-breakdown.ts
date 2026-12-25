import { scoringDomain } from './services/scoring-service';

/** 得点の内訳の項目（speed と time は、遊び終わったときに加わる） */
export type ScoreKind = 'ramp' | 'combo' | 'item' | 'enemy' | 'nearMiss' | 'speed' | 'time';

/** 得点の内訳。得点は常にここから計算する */
export type ScoreBreakdown = Readonly<Record<ScoreKind, number>>;

export const createScoreBreakdown = (): ScoreBreakdown => ({
  ramp: 0,
  combo: 0,
  item: 0,
  enemy: 0,
  nearMiss: 0,
  speed: 0,
  time: 0,
});

/** 内訳に点を足す */
export const addPoints = (points: ScoreBreakdown, kind: ScoreKind, amount: number): ScoreBreakdown => ({
  ...points,
  [kind]: points[kind] + amount,
});

/** 遊んでいる間の得点（速度・タイムのボーナスを含まない） */
export const calcPlayScore = ({ ramp, combo, item, enemy, nearMiss }: ScoreBreakdown): number =>
  ramp + combo + item + enemy + nearMiss;

/** 最終スコア（内訳のすべての合計） */
export const calcFinalScore = (points: ScoreBreakdown): number =>
  scoringDomain.calcFinal(calcPlayScore(points), points.speed, points.time);
