import { hasLattice, hasRoads, roadKindAt } from './landmarks';
import { HOUR_IDS } from '../domain/rules';
import type { HourId } from '../domain/rules';

const cells = Array.from({ length: 49 }, (_, index) => ({ x: index % 7, y: Math.floor(index / 7) }));
const roadCells = (hour: HourId, kind: string): ReadonlyArray<string> =>
  cells.filter((cell) => roadKindAt(hour, cell) === kind).map(({ x, y }) => `${x},${y}`);

describe('landmarks（見た目だけの目印）', () => {
  it('亥の刻は、右端の列が大路（大宮大路）。小路は無い', () => {
    expect(roadCells('boar', 'oji')).toEqual(['6,0', '6,1', '6,2', '6,3', '6,4', '6,5', '6,6']);
    expect(roadCells('boar', 'koji')).toEqual([]);
  });

  it('子の刻は、まんなかの縦1本が大路、横の2本が小路', () => {
    expect(roadCells('rat', 'oji')).toEqual(['3,0', '3,1', '3,2', '3,3', '3,4', '3,5', '3,6']);
    expect(roadCells('rat', 'koji')).toEqual(['0,1', '1,1', '2,1', '4,1', '5,1', '6,1', '0,5', '1,5', '2,5', '4,5', '5,5', '6,5']);
  });

  it('大路と小路が交わるマスは、大路', () => {
    expect(roadKindAt('rat', { x: 3, y: 1 })).toBe('oji');
    expect(roadKindAt('rat', { x: 3, y: 5 })).toBe('oji');
  });

  it('丑と寅の刻には、道の目印が無い', () => {
    expect(HOUR_IDS.filter(hasRoads)).toEqual(['boar', 'rat']);
    expect(cells.every((cell) => roadKindAt('ox', cell) === undefined && roadKindAt('tiger', cell) === undefined)).toBe(true);
  });

  it('格子戸の飾りは、子の刻だけ', () => {
    expect(HOUR_IDS.filter(hasLattice)).toEqual(['rat']);
  });
});
