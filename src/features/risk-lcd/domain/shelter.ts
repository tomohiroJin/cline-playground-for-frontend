import type { GameState } from './types';
import { LANES } from './game-config';

/**
 * 1つの避難所が、1ステージに防げる回数
 *
 * 制限が無いと、避難所から動かないことが答えになる。使い切った避難所は、
 * そのステージの間だけ普通のレーン（倍率どおりの得点・被弾あり）に戻る。
 */
export const SHELTER_USES_PER_STAGE = 2;

type ShelterState = Pick<GameState, 'st' | 'shelterLeft'>;

/** いま障害を防げる避難所のレーン */
export function activeShelters(g: ShelterState): number[] {
  return g.st.sf.filter(l => g.shelterLeft[l] > 0);
}

/** そのレーンの避難所が、このステージであと何回防げるか。避難所でなければ 0 */
export function shelterUsesLeft(g: ShelterState, lane: number): number {
  return g.st.sf.includes(lane) ? g.shelterLeft[lane] : 0;
}

/** ステージの始めに、避難所の回数を戻す（GameState を直接ミューテーションする） */
export function refillShelters(g: Pick<GameState, 'shelterLeft'>): void {
  g.shelterLeft = LANES.map(() => SHELTER_USES_PER_STAGE);
}
