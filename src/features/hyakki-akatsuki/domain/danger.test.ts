import { dangerCellsAt, isDangerAt, processionPositionAt } from './danger';
import type { Procession } from './boar-hour';
import { toPositionKey } from './position';

const procession: Procession = {
  yokai: 'oni',
  path: [
    { x: 6, y: 3 },
    { x: 5, y: 3 },
    { x: 5, y: 4 },
  ],
};

const keysOf = (cells: ReadonlyArray<{ x: number; y: number }>): ReadonlyArray<string> =>
  cells.map(toPositionKey).sort();

describe('danger（行列の位置と危険マス）', () => {
  describe('processionPositionAt', () => {
    it('手数ぶんだけ道筋を進んだ位置を返す', () => {
      expect(processionPositionAt(procession, 0)).toEqual({ x: 6, y: 3 });
      expect(processionPositionAt(procession, 2)).toEqual({ x: 5, y: 4 });
    });

    it('道筋を通り抜けたあとは盤面にいない', () => {
      expect(processionPositionAt(procession, 3)).toBeUndefined();
    });
  });

  describe('dangerCellsAt', () => {
    it('鬼の危険マスは、自分のいるマスと周囲8マスである', () => {
      expect(keysOf(dangerCellsAt(procession, 1))).toEqual(
        ['4,2', '4,3', '4,4', '5,2', '5,3', '5,4', '6,2', '6,3', '6,4'].sort()
      );
    });

    it('盤面の外にはみ出す危険マスは含めない', () => {
      expect(keysOf(dangerCellsAt(procession, 0))).toEqual(['5,2', '5,3', '5,4', '6,2', '6,3', '6,4'].sort());
    });

    it('行列が盤面にいないときは危険マスがない', () => {
      expect(dangerCellsAt(procession, 3)).toEqual([]);
    });
  });

  describe('isDangerAt', () => {
    it('斜めの隣は危険である', () => {
      expect(isDangerAt(procession, 1, { x: 4, y: 2 })).toBe(true);
    });

    it('2マス離れていれば危険でない', () => {
      expect(isDangerAt(procession, 1, { x: 3, y: 3 })).toBe(false);
    });
  });
});
