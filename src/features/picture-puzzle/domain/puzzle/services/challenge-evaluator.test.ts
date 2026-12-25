import { evaluateChallenge } from './challenge-evaluator';
import { getDivisionStandard } from '../../scoring/division-standard';

const division = 4;
const { moves, seconds } = getDivisionStandard(division);

describe('evaluateChallenge', () => {
  it('時間内かつ手数内は gold', () => {
    expect(
      evaluateChallenge({ elapsedSeconds: seconds - 1, actualMoves: moves - 1, division })
    ).toBe('gold');
  });

  it('時間内だが手数超過は silver', () => {
    expect(evaluateChallenge({ elapsedSeconds: seconds, actualMoves: moves + 1, division })).toBe(
      'silver'
    );
  });

  it('手数内だが時間超過は silver', () => {
    expect(evaluateChallenge({ elapsedSeconds: seconds + 1, actualMoves: moves, division })).toBe(
      'silver'
    );
  });

  it('両方未達（クリアのみ）は bronze', () => {
    expect(
      evaluateChallenge({ elapsedSeconds: seconds + 1, actualMoves: moves + 1, division })
    ).toBe('bronze');
  });

  it('境界値（ちょうど制限）は達成扱い', () => {
    expect(evaluateChallenge({ elapsedSeconds: seconds, actualMoves: moves, division })).toBe(
      'gold'
    );
  });

  it('制限は難易度ごとに違う', () => {
    const input = { elapsedSeconds: seconds, actualMoves: moves };
    expect(evaluateChallenge({ ...input, division: 3 })).toBe('bronze');
    expect(evaluateChallenge({ ...input, division: 5 })).toBe('gold');
  });
});
