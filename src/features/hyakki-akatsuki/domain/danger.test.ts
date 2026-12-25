import {
  adjacentYokaiAt,
  dangerCellsAt,
  isDangerAt,
  isSunlitAt,
  memberPositionAt,
  placementsAt,
  sunlitFromColumnAt,
  yokaiDangerCellsAt,
} from './danger';
import type { HourBoard, ProcessionMember } from './hour-board';
import { toPositionKey } from './position';
import type { Position } from './position';
import { BOARD_BASE } from '../test-helpers';

// 3行目を東から西へ歩き、左端の手前で南へ折れる道筋。上の1列は塀
const KASA: ProcessionMember = { yokai: 'kasa', delay: 0 };
const KITSUNE: ProcessionMember = { yokai: 'kitsune', delay: 2 };
const board: HourBoard = {
  ...BOARD_BASE,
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

  describe('yokaiDangerCellsAt', () => {
    it('進行方向は、次に進むマスの向きで決まる', () => {
      // 傘は (5,3) にいて西へ進む。前方2マスは (4,3) と (3,3)
      expect(keysOf(yokaiDangerCellsAt(board, KASA.yokai, 1, false))).toEqual(['3,3', '4,3', '5,3']);
    });

    it('角では、折れた先の向きが進行方向になる', () => {
      // 傘は (3,3) にいて、次は南の (3,4)
      expect(keysOf(yokaiDangerCellsAt(board, KASA.yokai, 3, false))).toEqual(['3,3', '3,4', '3,5']);
    });

    it('道筋の最後のマスでは、直前の向きを保つ', () => {
      expect(keysOf(yokaiDangerCellsAt(board, KASA.yokai, 4, false))).toEqual(['3,4', '3,5', '3,6']);
    });

    it('盤面の外と、入れないマス（塀）は含めない', () => {
      const alongWall: HourBoard = { ...board, path: [{ x: 6, y: 1 }, { x: 5, y: 1 }] };

      expect(keysOf(yokaiDangerCellsAt(alongWall, KITSUNE.yokai, 2, false))).toEqual(['5,2', '6,1']);
    });

    it('気づいた妖怪は、上下左右の隣も危険マスに加わる', () => {
      expect(keysOf(yokaiDangerCellsAt(board, KASA.yokai, 1, true))).toEqual(
        ['3,3', '4,3', '5,3', '5,2', '5,4', '6,3'].sort()
      );
    });

    it('盤面にいないときは危険マスがない', () => {
      expect(yokaiDangerCellsAt(board, KITSUNE.yokai, 0, true)).toEqual([]);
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

  describe('鬼火（四角い周回路を回り、偶数手だけ現れる）', () => {
    // (1,1)-(3,3) の四角を時計回りに回る。0手目は (1,1)
    const hiBoard: HourBoard = {
      ...board,
      hour: 'rat',
      members: [],
      tsuji: {
        kind: 'hi',
        loop: [
          { x: 1, y: 1 },
          { x: 2, y: 1 },
          { x: 3, y: 1 },
          { x: 3, y: 2 },
          { x: 3, y: 3 },
          { x: 2, y: 3 },
          { x: 1, y: 3 },
          { x: 1, y: 2 },
        ],
        offset: 0,
      },
    };

    it('偶数手には、周回路を手数のぶんだけ進んだマスにいる', () => {
      expect(placementsAt(hiBoard, 0)).toEqual([{ yokai: 'hi', position: { x: 1, y: 1 }, heading: { x: 0, y: 0 } }]);
      expect(placementsAt(hiBoard, 2).map(({ position }) => position)).toEqual([{ x: 3, y: 1 }]);
      expect(placementsAt(hiBoard, 8).map(({ position }) => position)).toEqual([{ x: 1, y: 1 }]);
    });

    it('奇数手には消えていて、危険マスもない', () => {
      expect(placementsAt(hiBoard, 1)).toEqual([]);
      expect(dangerCellsAt(hiBoard, 1, [])).toEqual([]);
    });

    it('現れている手には、自分と上下左右が危険である（入れないマスを除く）', () => {
      // 2手目は (3,1)。真上の (3,0) は塀
      expect(keysOf(dangerCellsAt(hiBoard, 2, []))).toEqual(['2,1', '3,1', '3,2', '4,1']);
    });

    it('0手目の位置は offset でずらせる', () => {
      const shifted: HourBoard = { ...hiBoard, tsuji: hiBoard.tsuji?.kind === 'hi' ? { ...hiBoard.tsuji, offset: 3 } : undefined };

      expect(placementsAt(shifted, 0).map(({ position }) => position)).toEqual([{ x: 3, y: 2 }]);
    });
  });

  describe('天狗（動かない）', () => {
    const tenBoard: HourBoard = { ...board, hour: 'tiger', members: [], tsuji: { kind: 'ten', position: { x: 3, y: 3 } } };

    it('どの手数でも同じマスにいる', () => {
      expect(placementsAt(tenBoard, 0).map(({ position }) => position)).toEqual([{ x: 3, y: 3 }]);
      expect(placementsAt(tenBoard, 5).map(({ position }) => position)).toEqual([{ x: 3, y: 3 }]);
    });

    it('自分のマスと、上下左右にちょうど3マス離れたマスが危険である（入れないマスを除く）', () => {
      // 真上に3マスの (3,0) は塀
      expect(keysOf(dangerCellsAt(tenBoard, 1, []))).toEqual(['0,3', '3,3', '3,6', '6,3']);
    });

    it('隣のマスは危険でなく、隣にいる妖怪として数えられる', () => {
      expect(isDangerAt(tenBoard, 1, [], { x: 3, y: 4 })).toBe(false);
      expect(adjacentYokaiAt(tenBoard, 1, { x: 3, y: 4 })).toEqual(['ten']);
    });
  });

  describe('送り狼', () => {
    it('手数だけからは位置が決まらないので、ここでは盤面にいないものとして扱う', () => {
      const okamiBoard: HourBoard = { ...board, hour: 'ox', members: [], tsuji: { kind: 'okami' } };

      expect(placementsAt(okamiBoard, 4)).toEqual([]);
    });
  });

  describe('朝日（最後の3手で、東の列から順に差す）', () => {
    // 6手の刻の、最後の3手（4・5・6手目）で差す。傘は 0 手目に (6,3) から西へ、狐は2手遅れ
    const dawnBoard: HourBoard = { ...board, hour: 'tiger', sunriseTurns: 3, tsuji: { kind: 'ten', position: { x: 5, y: 5 } } };

    it.each([
      [0, 7],
      [3, 7],
      [4, 6],
      [5, 5],
      [6, 4],
    ])('%i 手目には、%i 列目から東に差している（7 は、まだ差していない）', (step, column) => {
      expect(sunlitFromColumnAt(dawnBoard, step)).toBe(column);
    });

    it('朝日の差さない刻では、最後の手でも差さない', () => {
      expect(sunlitFromColumnAt(board, 6)).toBe(7);
      expect(isSunlitAt(board, 6, { x: 6, y: 3 })).toBe(false);
    });

    it('朝日の差すマスにいる妖怪は、盤の外へ押し出される（辻の妖怪も）', () => {
      expect(placementsAt(dawnBoard, 4).map(({ yokai }) => yokai)).toContain('ten');
      // 5手目: 5列目から東に差す。天狗 (5,5) が押し出される
      expect(placementsAt(dawnBoard, 5).map(({ yokai }) => yokai)).not.toContain('ten');
    });

    it('押し出された妖怪は、危険マスを持たず、隣にいても見覚えられない', () => {
      expect(isDangerAt(dawnBoard, 5, [], { x: 2, y: 5 })).toBe(false);
      expect(adjacentYokaiAt(dawnBoard, 5, { x: 5, y: 4 })).toEqual([]);
    });

    it('朝日の差さないマスにいる妖怪は、そのまま残る', () => {
      // 傘は4手目に (3,4)（道筋の5番目）にいる
      expect(memberPositionAt(dawnBoard, KASA, 4)).toEqual({ x: 3, y: 4 });
    });
  });
});
