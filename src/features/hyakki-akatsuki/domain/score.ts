/**
 * 得点（.docs/hyakki-20261225-01/design.md「得点」）。数値は rules.ts にある。
 */
import { SCORE } from './rules';
import type { YokaiId } from './yokai';

export { SCORE };

export type Sightings = {
  /** この手で見覚えた妖怪 */
  readonly sighted: ReadonlyArray<YokaiId>;
  /** この手より前に見覚えていた種 */
  readonly memorized: ReadonlyArray<YokaiId>;
  /** この手を含めて、何手続けて見覚えたか */
  readonly streak: number;
};

/** 得点の理由。new: 新しい種、known: 見覚え済みの種、streak: 連続の見覚え、survived: 刻を生き延びた */
export type GainKind = 'new' | 'known' | 'streak' | 'survived';

export type ScoreGain = {
  readonly kind: GainKind;
  /** 妖怪の数（new・known）か、続けて見覚えた手数（streak）。survived は 1 */
  readonly count: number;
  readonly points: number;
};

/** 1手ぶんの見覚えの得点を、理由ごとに分ける。0 点の理由は含めない */
export const explainSightings = ({ sighted, memorized, streak }: Sightings): ReadonlyArray<ScoreGain> => {
  const knownCount = sighted.filter((yokai) => memorized.includes(yokai)).length;
  const newCount = sighted.length - knownCount;
  // 連続の点は、2手目から付く
  const streakCount = sighted.length > 0 && streak >= 2 ? streak : 0;
  const gains: ReadonlyArray<ScoreGain> = [
    { kind: 'new', count: newCount, points: SCORE.newSpecies * newCount },
    { kind: 'known', count: knownCount, points: SCORE.knownSpecies * knownCount },
    { kind: 'streak', count: streakCount, points: SCORE.streakUnit * streakCount },
  ];
  return gains.filter(({ count }) => count > 0);
};

export const sumGains = (gains: ReadonlyArray<ScoreGain>): number => gains.reduce((total, { points }) => total + points, 0);

// 連続の点は、2手目から付く
const scoreStreak = (streak: number): number => (streak >= 2 ? SCORE.streakUnit * streak : 0);

/**
 * 1手ぶんの見覚えの得点。explainSightings の合計と同じ値になる（テストで確かめている）。
 * 盤面の判定がボットの先読みで何度も呼ぶので、理由の並びを作らずに直に足す。
 */
export const scoreSightings = ({ sighted, memorized, streak }: Sightings): number =>
  sighted.length === 0
    ? 0
    : sighted
        .map((yokai) => (memorized.includes(yokai) ? SCORE.knownSpecies : SCORE.newSpecies))
        .reduce((total, points) => total + points, scoreStreak(streak));
