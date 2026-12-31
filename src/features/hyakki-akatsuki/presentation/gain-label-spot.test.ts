import { chooseLabelSpot, labelCellsOf } from './gain-label-spot';
import { BOARD_SIZE, isInsideBoard, toPositionKey } from '../domain/position';
import type { Position } from '../domain/position';

const NOTHING = { yokaiCells: [], dangerCells: [] };
const ALL_CELLS: ReadonlyArray<Position> = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => ({
  x: index % BOARD_SIZE,
  y: Math.floor(index / BOARD_SIZE),
}));

describe('gain-label-spot（得点の理由の札の置き場所）', () => {
  it('ふだんは、童の右上の斜めに置く', () => {
    expect(chooseLabelSpot({ x: 3, y: 3 }, NOTHING)).toEqual({ column: 4, row: 2, side: 'right', level: 'above' });
  });

  it('童がどのマスにいても盤面に収まり、童のマスと上下左右の隣には重ならない', () => {
    ALL_CELLS.forEach((player) => {
      // どこに置いても邪魔になる、いちばん混んだ盤面でも守る
      [NOTHING, { yokaiCells: ALL_CELLS, dangerCells: ALL_CELLS }].forEach((obstacles) => {
        const cells = labelCellsOf(chooseLabelSpot(player, obstacles));

        expect(cells.every(isInsideBoard)).toBe(true);
        expect(cells.filter(({ x, y }) => Math.abs(x - player.x) + Math.abs(y - player.y) <= 1).map(toPositionKey)).toEqual([]);
      });
    });
  });

  it('妖怪のいるマスを避ける', () => {
    const cells = labelCellsOf(chooseLabelSpot({ x: 3, y: 3 }, { ...NOTHING, yokaiCells: [{ x: 5, y: 2 }] }));

    expect(cells.map(toPositionKey)).not.toContain('5,2');
  });

  it('斜めがどこも「×」なら、2行離れた空きに置く', () => {
    const dangerCells = ALL_CELLS.filter(({ y }) => y === 2 || y === 4);

    expect(chooseLabelSpot({ x: 3, y: 3 }, { ...NOTHING, dangerCells }).row).toBe(1);
  });
});
