import { YOKAI_IDS, dangerOffsetsOf, gazeOffsetAt, leftOf, neckLengthAt, yokaiKindOf } from './yokai';
import { toPositionKey } from './position';
import type { Position } from './position';

const WEST: Position = { x: -1, y: 0 };
const SOUTH: Position = { x: 0, y: 1 };

const keysOf = (cells: ReadonlyArray<Position>): ReadonlyArray<string> => cells.map(toPositionKey).sort();

describe('yokai（妖怪ごとの危険マスの形）', () => {
  it('名簿は12体で、並びは固定（鬼・火・傘・琵・輪・目・首・狐・猫・狼・天・鵺）', () => {
    expect(YOKAI_IDS).toEqual([
      'oni', 'hi', 'kasa', 'biwa', 'wa', 'me', 'kubi', 'kitsune', 'neko', 'okami', 'ten', 'nue',
    ]);
  });

  it('辻の妖怪は 火・狼・天 の3体で、ほかは行列', () => {
    expect(YOKAI_IDS.filter((yokai) => yokaiKindOf(yokai) === 'tsuji')).toEqual(['hi', 'okami', 'ten']);
  });

  it('送り狼のほかは、自分のいるマスが危険である', () => {
    const withoutSelf = YOKAI_IDS.filter(
      (yokai) => !dangerOffsetsOf(yokai, { heading: WEST, step: 0 }).some((offset) => offset.x === 0 && offset.y === 0)
    );

    expect(withoutSelf).toEqual(['okami']);
  });

  it('進行方向の左は、西へ進むとき南、南へ進むとき東', () => {
    expect(leftOf(WEST)).toEqual({ x: 0, y: 1 });
    expect(leftOf(SOUTH)).toEqual({ x: 1, y: 0 });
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

  describe('子の刻からの妖怪', () => {
    it('鬼火は、自分と上下左右が危険である', () => {
      expect(keysOf(dangerOffsetsOf('hi', { heading: WEST, step: 0 }))).toEqual(['0,0', '0,-1', '0,1', '-1,0', '1,0'].sort());
    });

    it.each([
      ['西', WEST, ['0,0', '-1,0', '-2,0', '-3,0']],
      ['南', SOUTH, ['0,0', '0,1', '0,2', '0,3']],
    ])('輪は進行方向（%s）の前方一直線3マスが危険である', (_name, heading, expected) => {
      expect(keysOf(dangerOffsetsOf('wa', { heading, step: 0 }))).toEqual([...expected].sort());
    });
  });

  describe('丑の刻からの妖怪', () => {
    it.each([
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 2],
      [5, 1],
      [6, 0],
      [9, 3],
    ])('%i 手目の首の長さは %i（0→1→2→3→2→1 をくり返す）', (step, expected) => {
      expect(neckLengthAt(step)).toBe(expected);
    });

    it('首は、進行方向の左側へ、長さのぶんだけ危険である', () => {
      // 西へ進むときの左は南
      expect(keysOf(dangerOffsetsOf('kubi', { heading: WEST, step: 0 }))).toEqual(['0,0']);
      expect(keysOf(dangerOffsetsOf('kubi', { heading: WEST, step: 2 }))).toEqual(['0,0', '0,1', '0,2'].sort());
      expect(keysOf(dangerOffsetsOf('kubi', { heading: WEST, step: 3 }))).toEqual(['0,0', '0,1', '0,2', '0,3'].sort());
    });

    it('送り狼には危険マスがない', () => {
      expect(dangerOffsetsOf('okami', { heading: WEST, step: 0 })).toEqual([]);
    });
  });

  describe('寅の刻の妖怪', () => {
    it('琵は、進行方向の左右それぞれ2マスが危険である', () => {
      expect(keysOf(dangerOffsetsOf('biwa', { heading: WEST, step: 0 }))).toEqual(
        ['0,0', '0,1', '0,2', '0,-1', '0,-2'].sort()
      );
    });

    it('猫は、前方の桂馬の位置2マスが危険である', () => {
      expect(keysOf(dangerOffsetsOf('neko', { heading: WEST, step: 0 }))).toEqual(['0,0', '-2,1', '-2,-1'].sort());
      expect(keysOf(dangerOffsetsOf('neko', { heading: SOUTH, step: 0 }))).toEqual(['0,0', '1,2', '-1,2'].sort());
    });

    it('天狗は、上下左右にちょうど3マス離れたマスだけが危険である（自分のマスを除いて）', () => {
      expect(keysOf(dangerOffsetsOf('ten', { heading: WEST, step: 0 }))).toEqual(
        ['0,0', '0,-3', '0,3', '-3,0', '3,0'].sort()
      );
    });

    it('鵺は、十字に2マスずつが危険である', () => {
      expect(keysOf(dangerOffsetsOf('nue', { heading: WEST, step: 0 }))).toEqual(
        ['0,0', '0,-1', '0,-2', '0,1', '0,2', '-1,0', '-2,0', '1,0', '2,0'].sort()
      );
    });
  });
});
