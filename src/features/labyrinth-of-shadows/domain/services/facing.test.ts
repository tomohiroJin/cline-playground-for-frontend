import { FIXED_MAZE_9X9 } from '../../test-helpers/fixed-maze';
import { countOpenCells, findOpenAngle } from './facing';

describe('findOpenAngle', () => {
  test.each([
    ['右', { x: 1, y: 5 }, 0],
    ['下', { x: 1, y: 1 }, Math.PI / 2],
    ['左', { x: 7, y: 5 }, Math.PI],
    ['上', { x: 7, y: 7 }, -Math.PI / 2],
  ])('通路が最も長く続く「%s」を向く', (_name, cell, angle) => {
    expect(findOpenAngle(FIXED_MAZE_9X9, cell)).toBe(angle);
  });

  test('壁までの空いたセルを数える', () => {
    expect(countOpenCells(FIXED_MAZE_9X9, { x: 1, y: 5 }, 1, 0)).toBe(6);
    expect(countOpenCells(FIXED_MAZE_9X9, { x: 1, y: 5 }, -1, 0)).toBe(0);
  });
});
