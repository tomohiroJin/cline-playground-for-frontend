import { simulateRun } from './helpers/rank-simulation';

const PLAYERS = [250, 350, 450].flatMap(reactionMs => [0, 0.5, 1].map(greed => ({ reactionMs, greed })));
const RUNS_PER_PLAYER = 100;

/** クリアしたランだけを集めた、ランクの割合 */
const clearRankShare = (loadout: string[], unlocks: string[]) => {
  const ranks = PLAYERS.flatMap(player =>
    Array.from({ length: RUNS_PER_PLAYER }, (_, seed) => simulateRun({ seed, loadout, unlocks, player })),
  ).filter(run => run.cleared).map(run => run.rank);
  const share = (rank: string) => ranks.filter(r => r === rank).length / ranks.length;
  return { 'S+': share('S+'), S: share('S'), A: share('A'), B: share('B') };
};

describe('クリア時のランクの散らばり（自動プレイ）', () => {
  it.each<[string, string[], string[]]>([
    ['STANDARD', ['standard'], []],
    ['ハイリスク信者', ['highrisk'], []],
    ['慎重派', ['cautious'], []],
    ['瞬間判断型', ['quickjudge'], []],
    ['一発逆転型', ['reversal'], []],
    ['ほぼ全購入', ['highrisk', 'cautious', 'reversal'], ['slot3', 'start_shield', 'score_base', 'stage6', 'oracle']],
  ])('%s: 1つのランクが7割を超えない', (_label, loadout, unlocks) => {
    const share = clearRankShare(loadout, unlocks);
    if (process.env.PRINT_RANKS) process.stdout.write(`${_label} ${JSON.stringify(share)}\n`);
    expect(Math.max(...Object.values(share))).toBeLessThanOrEqual(0.7);
  });
});
