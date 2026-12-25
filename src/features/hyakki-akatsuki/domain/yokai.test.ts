import { YOKAI_IDS, dangerOffsetsOf, gazeOffsetAt } from './yokai';
import { toPositionKey } from './position';
import type { Position } from './position';

const WEST: Position = { x: -1, y: 0 };
const SOUTH: Position = { x: 0, y: 1 };

const keysOf = (cells: ReadonlyArray<Position>): ReadonlyArray<string> => cells.map(toPositionKey).sort();

describe('yokai（妖怪ごとの危険マスの形）', () => {
  it('亥の刻の4体は、名簿の順（鬼・傘・目・狐）に並ぶ', () => {
    expect(YOKAI_IDS).toEqual(['oni', 'kasa', 'me', 'kitsune']);
  });

  it('どの妖怪も、自分のいるマスは危険である', () => {
    const hasSelf = YOKAI_IDS.map((yokai) =>
      dangerOffsetsOf(yokai, { heading: WEST, step: 0 }).some((offset) => offset.x === 0 && offset.y === 0)
    );

    expect(hasSelf).toEqual([true, true, true, true]);
  });

  it('鬼は周囲8マスが危険である', () => {
    expect(keysOf(dangerOffsetsOf('oni', { heading: WEST, step: 0 }))).toEqual(
      ['-1,-1', '0,-1', '1,-1', '-1,0', '0,0', '1,0', '-1,1', '0,1', '1,1'].sort()
    );
  });

  it.each([
    ['西', WEST, ['-1,0', '-2,0', '0,0']],
    ['南', SOUTH, ['0,1', '0,2', '0,0']],
  ])('傘は進行方向（%s）の前方2マスが危険である', (_name, heading, expected) => {
    expect(keysOf(dangerOffsetsOf('kasa', { heading, step: 0 }))).toEqual([...expected].sort());
  });

  it('狐は斜め4マスが危険である', () => {
    expect(keysOf(dangerOffsetsOf('kitsune', { heading: WEST, step: 0 }))).toEqual(
      ['-1,-1', '1,-1', '-1,1', '1,1', '0,0'].sort()
    );
  });

  describe('目の視線', () => {
    it.each([
      [0, { x: 0, y: -1 }],
      [1, { x: 1, y: 0 }],
      [2, { x: 0, y: 1 }],
      [3, { x: -1, y: 0 }],
      [4, { x: 0, y: -1 }],
    ])('%i 手目の視線は、北から始めて毎手、時計回りに90度回る', (step, expected) => {
      expect(gazeOffsetAt(step)).toEqual(expected);
    });

    it('視線の先2マスが危険である（進行方向には関係しない）', () => {
      expect(keysOf(dangerOffsetsOf('me', { heading: WEST, step: 1 }))).toEqual(['1,0', '2,0', '0,0'].sort());
    });
  });
});
