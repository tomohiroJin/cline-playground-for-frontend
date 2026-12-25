import { countSafeCells, findSurvivalRoute, solveBestScore } from './solver';
import { createBoarHour } from './boar-hour';
import { generateBoarHour } from './generate';
import { FIXED_BOAR_HOUR, playActions } from '../test-helpers';

// 鬼が開始位置 (3,3) の行をまっすぐ歩き、1手目には隣の列まで来ている。逃げ場はある
const CROSSING_START = createBoarHour(
  [6, 5, 4, 3, 2, 1, 0].map((x) => ({ x, y: 3 })),
  [0, 1, 2, 3]
);

// 開始位置の四方と自分のマスが、1手目からずっと危険になる盤面（鬼が開始位置の隣を行き来する）
const NO_ESCAPE = {
  ...createBoarHour([{ x: 3, y: 2 }, { x: 3, y: 3 }], [0, 1, 2, 3]),
  turnLimit: 1,
};

describe('solver（生還できる手順と最善点の探索）', () => {
  describe('findSurvivalRoute', () => {
    it('見つかった手順は、実際に打つと最後まで生き延びる', () => {
      const route = findSurvivalRoute(FIXED_BOAR_HOUR);

      expect(route).toHaveLength(12);
      expect(playActions(FIXED_BOAR_HOUR, route ?? [])).toMatchObject({ step: 12, status: 'survived' });
    });

    it('行列が開始位置を通る盤面でも、よける手順を見つける', () => {
      const route = findSurvivalRoute(CROSSING_START);

      expect(playActions(CROSSING_START, route ?? [])).toMatchObject({ status: 'survived' });
    });

    it('どう動いても見つかる盤面では、手順がない', () => {
      expect(findSurvivalRoute(NO_ESCAPE)).toBeUndefined();
    });
  });

  describe('solveBestScore', () => {
    it('固定の盤面の最善点は 410 点である', () => {
      expect(solveBestScore(FIXED_BOAR_HOUR)?.score).toBe(410);
    });

    it('最善の手順を実際に打つと、最善点と同じ得点で生き延びる', () => {
      const best = solveBestScore(FIXED_BOAR_HOUR);

      expect(playActions(FIXED_BOAR_HOUR, best?.route ?? [])).toMatchObject({ status: 'survived', score: 410 });
    });

    it('生成した盤面でも、最善の手順を打った得点が最善点と一致する（1手の解決と探索が食い違わない）', () => {
      const mismatches = Array.from({ length: 60 }, (_, index) => generateBoarHour(index + 1).board).filter((board) => {
        const best = solveBestScore(board);
        const played = best ? playActions(board, best.route) : undefined;
        return best !== undefined && (played?.status !== 'survived' || played.score !== best.score);
      });

      expect(mismatches).toEqual([]);
    });

    it('生還できない盤面では、最善点がない', () => {
      expect(solveBestScore(NO_ESCAPE)).toBeUndefined();
    });

    it('生還できる手順があるかどうかは、findSurvivalRoute と一致する', () => {
      const boards = Array.from({ length: 60 }, (_, index) => generateBoarHour(index + 1).board);

      expect(boards.map((board) => solveBestScore(board) !== undefined)).toEqual(
        boards.map((board) => findSurvivalRoute(board) !== undefined)
      );
    });
  });

  describe('countSafeCells', () => {
    it('1手目から最後の手まで、手番ごとの安全なマスの数を返す', () => {
      const counts = countSafeCells(FIXED_BOAR_HOUR);

      expect(counts).toHaveLength(12);
      // 1手目: 入れる42マスのうち、鬼 (5,2) の周囲9マスが危険
      expect(counts[0]).toBe(42 - 9);
    });
  });
});
