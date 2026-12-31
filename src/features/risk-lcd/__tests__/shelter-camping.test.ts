import { simulateRun } from './helpers/rank-simulation';

const PLAYERS = [250, 350, 450].flatMap(reactionMs => [0, 0.5, 1].map(greed => ({ reactionMs, greed })));
const RUNS_PER_PLAYER = 300;

/** 「狭路」を持って入ったステージの通過率 */
const passRate = (stage: number, camps: boolean) => {
  const entries = PLAYERS.flatMap(player =>
    Array.from({ length: RUNS_PER_PLAYER }, (_, seed) =>
      simulateRun({ seed, loadout: ['standard'], unlocks: [], player: { ...player, camps }, wantedPerk: 'narrow' })),
  ).flatMap(run => run.stages).filter(s => s.stage === stage && s.hasNarrow);
  return entries.filter(s => s.passed).length / entries.length;
};

describe('「狭路」の避難所に居座る自動プレイ', () => {
  it.each([[3, 2], [4, 3], [5, 4]])('ST%i の通過率が、読んで避ける自動プレイを下回る', (label, stage) => {
    const camping = passRate(stage, true);
    const reading = passRate(stage, false);
    if (process.env.PRINT_RANKS) process.stdout.write(`ST${label} 居座る ${camping.toFixed(3)} / 読む ${reading.toFixed(3)}\n`);
    expect(camping).toBeLessThan(reading);
  });
});
