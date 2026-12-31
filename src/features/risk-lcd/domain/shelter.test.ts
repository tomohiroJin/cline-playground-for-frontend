import { activeShelters, refillShelters, shelterUsesLeft, SHELTER_USES_PER_STAGE } from './shelter';
import { mergeStyles } from './style-merge';

const state = (sf: number[], shelterLeft: number[]) => ({ st: { ...mergeStyles(['standard']), sf }, shelterLeft });

describe('避難所の回数', () => {
  it('回数が残っている避難所だけが障害を防ぐ', () => {
    expect(activeShelters(state([0, 2], [0, 2, 1]))).toEqual([2]);
  });

  it('避難所でないレーンの残り回数は 0 になる', () => {
    const g = state([2], [2, 2, 1]);
    expect([0, 1, 2].map(l => shelterUsesLeft(g, l))).toEqual([0, 0, 1]);
  });

  it('ステージの始めに、使った分が戻る', () => {
    const g = state([2], [2, 2, 0]);
    refillShelters(g);
    expect(shelterUsesLeft(g, 2)).toBe(SHELTER_USES_PER_STAGE);
  });
});
