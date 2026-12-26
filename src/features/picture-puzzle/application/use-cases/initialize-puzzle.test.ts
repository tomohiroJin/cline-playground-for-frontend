import { createSeededRandom } from '../../../../tests/seeded-random';
import { initializePuzzle } from './initialize-puzzle';
import { isInCorrectPosition } from '../../domain/puzzle/entities/puzzle-piece';

describe('initializePuzzle ユースケース', () => {
  it('指定された分割数でパズルを初期化する', () => {
    const result = initializePuzzle(4);
    expect(result.pieces).toHaveLength(16);
    expect(result.division).toBe(4);
    expect(result.moveCount).toBe(0);
  });

  it('初期化後のパズルはシャッフルされている', () => {
    const result = initializePuzzle(4);
    // シャッフルされているので未完成のはず
    expect(result.isCompleted).toBe(false);
  });

  it('空白ピースが1つだけ存在する', () => {
    const result = initializePuzzle(3);
    const emptyPieces = result.pieces.filter(p => p.isEmpty);
    expect(emptyPieces).toHaveLength(1);
  });

  it('シャッフル回数を指定できる', () => {
    const result = initializePuzzle(2, { shuffleMovesOverride: 5 });
    expect(result.pieces).toHaveLength(4);
  });
});

describe('initializePuzzle シード対応', () => {
  it('同一シードは同一配置を生成する（同日同一シードで再現）', () => {
    const a = initializePuzzle(4, { seed: 20260709 });
    const b = initializePuzzle(4, { seed: 20260709 });
    expect(a.pieces.map(p => p.currentPosition)).toEqual(b.pieces.map(p => p.currentPosition));
    expect(a.emptyPosition).toEqual(b.emptyPosition);
    expect(a.isCompleted).toBe(false);
  });

  it('異なるシードは異なる配置になり得る', () => {
    const a = initializePuzzle(4, { seed: 1 });
    const b = initializePuzzle(4, { seed: 2 });
    expect(a.pieces.map(p => p.currentPosition)).not.toEqual(b.pieces.map(p => p.currentPosition));
  });

  it('seed 未指定時は従来どおり未完成のボードを返す', () => {
    const board = initializePuzzle(3);
    expect(board.isCompleted).toBe(false);
  });

  // 事後条件「必ず未完成」の回帰テスト。
  // 再シャッフルのフォールバックがループ最終試行と同一シードだと、
  // 完成済みボードをそのまま返し得たバグ（seed 対応で混入）への回帰防止。
  // フォールバック自体は通常引数では到達不可能なため、シード指定パス全体で
  // 事後条件が守られること（＝完成済みボードを返さないこと）を複数シード×分割数で担保する。
  it.each([
    [1, 2],
    [2, 3],
    [3, 4],
    [42, 5],
    [20260709, 4],
    [99999999, 3],
  ])('シード %i・分割数 %i でも完成済みボードは返さない', (seed, division) => {
    expect(initializePuzzle(division, { seed }).isCompleted).toBe(false);
  });
});

describe('initializePuzzle の崩れ具合', () => {
  /** 開始時点で正しい位置にあるピースの割合 */
  const correctRatio = (division: number, seed: number): number => {
    const tiles = initializePuzzle(division, { seed }).pieces.filter(p => !p.isEmpty);
    return tiles.filter(isInCorrectPosition).length / tiles.length;
  };

  it.each([
    [2, 0],
    [3, 0.15],
    [4, 0.15],
    [5, 0.15],
    [6, 0.15],
    [8, 0.15],
    [10, 0.15],
    [16, 0.2],
    [32, 0.25],
  ])('%i 分割では、正しい位置に残るピースが %f 以下', (division, limit) => {
    const seeds = division >= 16 ? 10 : 100;
    for (let seed = 1; seed <= seeds; seed++) {
      expect(correctRatio(division, seed)).toBeLessThanOrEqual(limit);
    }
  });

  it('2×2 でも、シードによって3通り以上の配置になる', () => {
    const layouts = Array.from({ length: 50 }, (_, seed) =>
      JSON.stringify(initializePuzzle(2, { seed }).pieces.map(p => p.currentPosition))
    );
    expect(new Set(layouts).size).toBeGreaterThanOrEqual(3);
  });
});

describe('initializePuzzle の乱数の順番と回数', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  // 種を固定した乱数での結果の記録。乱数を呼ぶ順番か回数が変わると、値がずれて失敗する
  it.each([2, 3, 4, 8])('%d 分割の配置が、記録した結果と同じ', division => {
    const random = createSeededRandom(20261225);
    jest.spyOn(Math, 'random').mockImplementation(() => random());

    const { pieces, emptyPosition } = initializePuzzle(division);

    expect({
      pieces: pieces.map(p => `${p.currentPosition.row},${p.currentPosition.col}`).join(' '),
      emptyPosition,
      next: random(),
    }).toMatchSnapshot();
  });
});
