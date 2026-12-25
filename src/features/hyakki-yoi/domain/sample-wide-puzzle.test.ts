import { SAMPLE_WIDE_PUZZLE } from './sample-wide-puzzle';
import { ROSTER } from './roster';
import { solvePuzzle } from './solver';

describe('SAMPLE_WIDE_PUZZLE（開発用の 15×15 の試し盤）', () => {
  it('15×15 である', () => {
    const { solution } = SAMPLE_WIDE_PUZZLE;

    expect([solution.length, ...solution.map((row) => row.length)]).toEqual(Array(16).fill(15));
  });

  it('推論だけで解ける', () => {
    expect(solvePuzzle(SAMPLE_WIDE_PUZZLE.clues).status).toBe('solved');
  });

  it('名簿の妖怪の id を使わない（進行の保存や絵巻と混ざらない）', () => {
    expect(ROSTER.map((yokai) => yokai.id)).not.toContain(SAMPLE_WIDE_PUZZLE.id);
  });
});
