import { computeClues } from './clues';
import { PUZZLES } from './puzzles';
import { inspectQuality } from './puzzle-quality-test-helpers';
import { ROSTER } from './roster';

describe('PUZZLES（収録する問題）', () => {
  it('10×10 の7体を、名簿の順に収録する', () => {
    expect(PUZZLES.map((puzzle) => `${puzzle.id}:${puzzle.name}`)).toEqual([
      'oni:青鬼',
      'onibi:鬼火',
      'karakasa:唐傘',
      'biwa:琵琶',
      'hitotsume:一つ目小僧',
      'kitsune:狐',
      'nekomata:猫又',
    ]);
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

  it.each(PUZZLES.map((puzzle) => [puzzle.name, puzzle] as const))('%s は 10×10 の盤面である', (_, puzzle) => {
    expect([puzzle.solution.length, ...puzzle.solution.map((row) => row.length)]).toEqual(Array(11).fill(10));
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
