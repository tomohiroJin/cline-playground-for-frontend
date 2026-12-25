import { BOAR_HOUR, isWalkable } from './boar-hour';
import { BOARD_SIZE, isInsideBoard } from './position';

describe('BOAR_HOUR（亥の刻・美福門の前の盤面）', () => {
  it('手数は12手である', () => {
    expect(BOAR_HOUR.turnLimit).toBe(12);
  });

  it('上の1列は築地塀で、中央だけが門である', () => {
    const topRow = Array.from({ length: BOARD_SIZE }, (_, x) => BOAR_HOUR.terrainAt({ x, y: 0 }));

    expect(topRow).toEqual(['wall', 'wall', 'wall', 'gate', 'wall', 'wall', 'wall']);
  });

  it('塀と門には入れず、それ以外の盤面の中のマスには入れる', () => {
    expect(isWalkable(BOAR_HOUR, { x: 0, y: 0 })).toBe(false);
    expect(isWalkable(BOAR_HOUR, { x: 3, y: 0 })).toBe(false);
    expect(isWalkable(BOAR_HOUR, { x: 3, y: 1 })).toBe(true);
    expect(isWalkable(BOAR_HOUR, { x: 7, y: 3 })).toBe(false);
  });

  it('行列は右端（大宮大路）から入る', () => {
    expect(BOAR_HOUR.procession.path[0].x).toBe(BOARD_SIZE - 1);
  });

  it('道筋は12手のあいだ途切れず、盤面の中の入れるマスだけを通る', () => {
    const { path } = BOAR_HOUR.procession;

    expect(path.length).toBeGreaterThanOrEqual(BOAR_HOUR.turnLimit + 1);
    expect(path.every((cell) => isInsideBoard(cell) && isWalkable(BOAR_HOUR, cell))).toBe(true);
  });

  it('道筋の隣り合うマスは、上下左右に1マスだけ離れている', () => {
    const { path } = BOAR_HOUR.procession;
    const distances = path.slice(1).map((cell, i) => Math.abs(cell.x - path[i].x) + Math.abs(cell.y - path[i].y));

    expect(distances.every((distance) => distance === 1)).toBe(true);
  });

  it('プレイヤーは入れるマスから始まる', () => {
    expect(isWalkable(BOAR_HOUR, BOAR_HOUR.playerStart)).toBe(true);
  });
});
