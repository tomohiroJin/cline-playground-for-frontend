import { computeClues } from './clues';
import { PUZZLES } from './puzzles';
import { inspectQuality } from './puzzle-quality-test-helpers';
import { ROSTER } from './roster';

describe('PUZZLES（収録する問題）', () => {
  it('名簿の12体を、名簿の順にすべて収録する', () => {
    expect(PUZZLES.map((puzzle) => `${puzzle.id}:${puzzle.name}`)).toEqual(
      ROSTER.map((yokai) => `${yokai.id}:${yokai.name}`),
    );
  });

  it('収録の並びは、名簿の並びを崩さない', () => {
    const positions = PUZZLES.map((puzzle) => ROSTER.findIndex((yokai) => yokai.id === puzzle.id));

    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('謎かけは名簿のものを使う', () => {
    expect(PUZZLES.map((puzzle) => puzzle.riddle)).toEqual(
      PUZZLES.map((puzzle) => ROSTER.find((yokai) => yokai.id === puzzle.id)?.riddle),
    );
  });

  /** 仕様の期待値（design.md 2章の「宵の盤面」）。名簿の順 */
  const EXPECTED_SIZES = [10, 10, 10, 10, 15, 10, 15, 10, 10, 15, 15, 15];

  it('盤面の大きさが、仕様の期待値と一致する', () => {
    expect(PUZZLES.map((puzzle) => puzzle.solution.length)).toEqual(EXPECTED_SIZES);
  });

  it.each(PUZZLES.map((puzzle) => [puzzle.name, puzzle] as const))('%s の盤面は正方形である', (_, puzzle) => {
    expect(puzzle.solution.map((row) => row.length)).toEqual(puzzle.solution.map(() => puzzle.solution.length));
  });

  it.each(PUZZLES.map((puzzle) => [puzzle.name, puzzle] as const))(
    '%s の数字は、答えの絵から算出したものと一致する',
    (_, puzzle) => {
      expect(puzzle.clues).toEqual(computeClues(puzzle.solution));
    },
  );

  it.each(PUZZLES.map((puzzle) => [puzzle.name, puzzle] as const))(
    '%s は品質ゲート 1〜5（推論だけで解ける・塗りの比率・空の行列・最初の掃引・市松と孤立）を通る',
    (_, puzzle) => {
      expect(inspectQuality(puzzle.solution)).toEqual([]);
    },
  );
});
