// 自動操作で通しに遊ばせ、撃つことと揃えることが同じ向きに働くかを確かめる

import { runAutopilot } from '../__tests__/helpers/autopilot';
import { COMBO_CONFIG, CONFIG } from './constants';

const SEEDS = [1, 2, 3, 4, 5];
const FINAL_STAGE = CONFIG.stages.length;

describe('通しプレイ（乱数の種を固定した自動操作）', () => {
  test('最終面は、落ちてくるマスを順に撃てばほぼクリアでき、撃たなければ必ず積み上がること', () => {
    const played = SEEDS.map(seed => runAutopilot({ seed, stage: FINAL_STAGE, moveMs: 80 }));
    const idle = SEEDS.map(seed => runAutopilot({ seed, stage: FINAL_STAGE, shoots: false }));
    expect(played.filter(r => r.outcome === 'ending').length).toBeGreaterThanOrEqual(SEEDS.length - 1);
    expect(idle.map(r => r.outcome)).toEqual(SEEDS.map(() => 'over'));
    played.forEach((r, i) => expect(r.state.lines).toBeGreaterThan(idle[i].state.lines));
  });

  test('ステージ2で順に撃つだけで、コンボ倍率の最上段でラインを消せること', () => {
    const { maxCombo, lineMultipliers, outcome } = runAutopilot({ seed: 1, stage: 2 });
    const top = COMBO_CONFIG.multiplierTable[COMBO_CONFIG.multiplierTable.length - 1];
    expect(outcome).toBe('clear');
    expect(maxCombo).toBeGreaterThanOrEqual(top.minCombo);
    expect(lineMultipliers).toContain(top.multiplier);
  });
});
