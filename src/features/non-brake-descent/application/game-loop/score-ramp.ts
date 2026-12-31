import { comboDomain } from '../../domain/services/combo-service';
import { scoringDomain } from '../../domain/services/scoring-service';

/** 坂を1つ下りたときの加点と、更新後のコンボ */
export interface RampScoreResult {
  readonly points: number;
  /** points のうち、坂そのものの点 */
  readonly basePoints: number;
  /** points のうち、コンボの点 */
  readonly comboPoints: number;
  readonly combo: number;
  readonly comboTimer: number;
  /** コンボの演出（音と得点の表示）を出すか */
  readonly showsCombo: boolean;
}

/** 坂を1つ下りたときの加点を決める。速さが足りなければコンボは切れる */
export const scoreRamp = (speed: number, combo: number, comboTimer: number): RampScoreResult => {
  const next = comboDomain.shouldActivate(speed) ? comboDomain.increment(combo, comboTimer, speed) : comboDomain.reset();
  const { base, bonus } = scoringDomain.calcRampScore(speed, next.combo);
  return { points: base + bonus, basePoints: base, comboPoints: bonus, combo: next.combo, comboTimer: next.timer, showsCombo: next.combo > 1 };
};
