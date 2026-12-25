import { adjacentYokaiAt, dangerCellsAt, isDangerAt, memberDangerCellsAt, memberPositionAt } from './danger';
import type { HourBoard, ProcessionMember } from './boar-hour';
import { toPositionKey } from './position';
import type { Position } from './position';

// 3行目を東から西へ歩き、左端の手前で南へ折れる道筋。上の1列は塀
const KASA: ProcessionMember = { yokai: 'kasa', delay: 0 };
const KITSUNE: ProcessionMember = { yokai: 'kitsune', delay: 2 };
const board: HourBoard = {
  turnLimit: 6,
  playerStart: { x: 0, y: 6 },
  terrainAt: (position) => (position.y === 0 ? 'wall' : 'ground'),
  path: [
    { x: 6, y: 3 },
    { x: 5, y: 3 },
    { x: 4, y: 3 },
    { x: 3, y: 3 },
    { x: 3, y: 4 },
  ],
  members: [KASA, KITSUNE],
};

const keysOf = (cells: ReadonlyArray<Position>): ReadonlyArray<string> => cells.map(toPositionKey).sort();

describe('danger（行列の位置と危険マス）', () => {
  describe('memberPositionAt', () => {
    it('手数ぶんだけ道筋を進んだ位置を返す', () => {
      expect(memberPositionAt(board, KASA, 0)).toEqual({ x: 6, y: 3 });
      expect(memberPositionAt(board, KASA, 4)).toEqual({ x: 3, y: 4 });
    });

    it('出発の時差があるあいだは、まだ盤面にいない', () => {
      expect(memberPositionAt(board, KITSUNE, 1)).toBeUndefined();
      expect(memberPositionAt(board, KITSUNE, 2)).toEqual({ x: 6, y: 3 });
    });

    it('道筋を通り抜けたあとは盤面にいない', () => {
      expect(memberPositionAt(board, KASA, 5)).toBeUndefined();
    });
  });

  describe('memberDangerCellsAt', () => {
    it('進行方向は、次に進むマスの向きで決まる', () => {
      // 傘は (5,3) にいて西へ進む。前方2マスは (4,3) と (3,3)
      expect(keysOf(memberDangerCellsAt(board, KASA, 1, false))).toEqual(['3,3', '4,3', '5,3']);
    });

    it('角では、折れた先の向きが進行方向になる', () => {
      // 傘は (3,3) にいて、次は南の (3,4)
      expect(keysOf(memberDangerCellsAt(board, KASA, 3, false))).toEqual(['3,3', '3,4', '3,5']);
    });

    it('道筋の最後のマスでは、直前の向きを保つ', () => {
      expect(keysOf(memberDangerCellsAt(board, KASA, 4, false))).toEqual(['3,4', '3,5', '3,6']);
    });

    it('盤面の外と、入れないマス（塀）は含めない', () => {
      const alongWall: HourBoard = { ...board, path: [{ x: 6, y: 1 }, { x: 5, y: 1 }] };

      expect(keysOf(memberDangerCellsAt(alongWall, KITSUNE, 2, false))).toEqual(['5,2', '6,1']);
    });

    it('気づいた妖怪は、上下左右の隣も危険マスに加わる', () => {
      expect(keysOf(memberDangerCellsAt(board, KASA, 1, true))).toEqual(
        ['3,3', '4,3', '5,3', '5,2', '5,4', '6,3'].sort()
      );
    });

    it('盤面にいないときは危険マスがない', () => {
      expect(memberDangerCellsAt(board, KITSUNE, 0, true)).toEqual([]);
    });
  });

  describe('dangerCellsAt', () => {
    it('盤面にいる全員の危険マスを、重なりなく合わせる', () => {
      // 2手目: 傘は (4,3) で前方 (3,3)(2,3)。狐は (6,3) で斜め (5,2)(5,4)
      expect(keysOf(dangerCellsAt(board, 2, []))).toEqual(['2,3', '3,3', '4,3', '5,2', '5,4', '6,3'].sort());
    });

    it('気づいた妖怪だけ、上下左右の隣が加わる', () => {
      expect(keysOf(dangerCellsAt(board, 2, ['kitsune']))).toEqual(
        ['2,3', '3,3', '4,3', '5,2', '5,4', '6,3', '5,3', '6,2', '6,4'].sort()
      );
    });
  });

  describe('isDangerAt', () => {
    it('危険マスなら true、そうでなければ false を返す', () => {
      expect(isDangerAt(board, 2, [], { x: 3, y: 3 })).toBe(true);
      expect(isDangerAt(board, 2, [], { x: 4, y: 4 })).toBe(false);
    });
  });

  describe('adjacentYokaiAt', () => {
    it('上下左右の隣にいる妖怪を返す', () => {
      expect(adjacentYokaiAt(board, 2, { x: 4, y: 4 })).toEqual(['kasa']);
    });

    it('斜めの隣や、離れた妖怪は含めない', () => {
      expect(adjacentYokaiAt(board, 2, { x: 3, y: 4 })).toEqual([]);
    });

    it('2体の隣にいれば、名簿の順に両方を返す', () => {
      // 4手目: 傘は (3,4)、狐は (4,3)。(4,4) は両方の隣
      expect(adjacentYokaiAt(board, 4, { x: 4, y: 4 })).toEqual(['kasa', 'kitsune']);
    });
  });
});
