/**
 * 安定性の計算（純粋関数）
 */
import { clamp } from '../../../../shared/utils/math-utils';

/** 1スプリントあたりの負債 1pt で下がる安定性（3スプリントなら合計の負債 1pt で 1.5 下がる） */
const STABILITY_LOSS_PER_DEBT = 4.5;

/**
 * 安定性（0〜100）
 *
 * 合計の負債で見ると長いゲームほど必ず下がるので、1スプリントあたりの負債で見る。
 * @param debt 残っている負債
 * @param finishedSprints 終えたスプリントの数（最初のスプリントの途中は 0）
 */
export function calculateStability(debt: number, finishedSprints: number): number {
  const debtPerSprint = debt / Math.max(1, finishedSprints);
  return clamp(100 - debtPerSprint * STABILITY_LOSS_PER_DEBT, 0, 100);
}
