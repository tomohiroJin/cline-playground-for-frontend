/**
 * 得点（.docs/hyakki-20261225-01/design.md「得点」）。値は仮のもので、12/30 の判定で調整する。
 */
import type { YokaiId } from './yokai';

export const SCORE = {
  newSpecies: 100,
  knownSpecies: 10,
  streakUnit: 10,
  hourSurvived: 50,
} as const;

export type Sightings = {
  /** この手で見覚えた妖怪 */
  readonly sighted: ReadonlyArray<YokaiId>;
  /** この手より前に見覚えていた種 */
  readonly memorized: ReadonlyArray<YokaiId>;
  /** この手を含めて、何手続けて見覚えたか */
  readonly streak: number;
};

// 連続の点は、2手目から付く
const scoreStreak = (streak: number): number => (streak >= 2 ? SCORE.streakUnit * streak : 0);

/** 1手ぶんの見覚えの得点 */
export const scoreSightings = ({ sighted, memorized, streak }: Sightings): number =>
  sighted.length === 0
    ? 0
    : sighted
        .map((yokai) => (memorized.includes(yokai) ? SCORE.knownSpecies : SCORE.newSpecies))
        .reduce((total, points) => total + points, scoreStreak(streak));
