import { renderCascadeFrame, renderFinalFrame } from './cascade-renderer';
import { ROWS } from '../../domain/game-config';

describe('renderCascadeFrame', () => {
  // ヘルパー: bf 計算関数のモック
  const calcBf = (_l: number) => 3; // 全レーン bf=3

  it('bf 以降の行に障害物セグメントを配置する', () => {
    const result = renderCascadeFrame({
      row: 5,
      obstacles: [1],
      fake: null,
      calcBf,
      shelterLanes: [],
    });

    // row=5, bf=3 → row >= bf なので segs[1][5] に 'warn' が入る
    expect(result.segs[1][5]).toBe('warn');
    // bf=3 から row=5 の手前(3,4)は 'danger'
    expect(result.segs[1][3]).toBe('danger');
    expect(result.segs[1][4]).toBe('danger');
  });

  it('bf より前の行は影響なし', () => {
    const result = renderCascadeFrame({
      row: 2,
      obstacles: [1],
      fake: null,
      calcBf: () => 3,
      shelterLanes: [],
    });

    // row=2 < bf=3 → 何も配置されない
    expect(result.segs[1][2]).toBeNull();
  });

  describe('「SAFE?」の表示', () => {
    const frame = (row: number, falls: boolean, shelterLanes: number[] = []) => renderCascadeFrame({
      row,
      obstacles: falls ? [1] : [0],
      fake: { lane: 1, falls },
      calcBf: () => 0,
      shelterLanes,
    });

    it('正体が分かるまでは、落ちてくる側も消える側も同じ表示になる', () => {
      const real = frame(3, true);
      const bluff = frame(3, false);

      expect(real.texts[1].slice(0, 4)).toEqual(['?', '?', '?', 'SAFE?']);
      expect(bluff.texts[1]).toEqual(real.texts[1]);
      expect(bluff.segs[1]).toEqual(real.segs[1]);
    });

    it('正体が分かると、落ちてくる側は ╳、消える側は SAFE に変わる', () => {
      const real = frame(4, true);
      const bluff = frame(4, false);

      expect(real.segs[1].slice(0, 5)).toEqual(['danger', 'danger', 'danger', 'danger', 'warn']);
      expect(bluff.segs[1].slice(0, 5)).toEqual(Array(5).fill('fakeSafe'));
      expect(bluff.texts[1][4]).toBe('─SAFE─');
    });

    it('正体が分かるまでは、危険レーンに含めない', () => {
      const at = (row: number) => renderCascadeFrame({
        row, obstacles: [1], fake: { lane: 1, falls: true }, calcBf: () => 4, shelterLanes: [],
      }).dangerLanes;

      expect(at(5)).toEqual([]);
      expect(at(6)).toEqual([1]);
    });

    it('避難所のレーンには出さない', () => {
      expect(frame(2, true, [1]).segs[1][2]).toBe('shieldWarn');
      expect(frame(2, false, [1]).segs[1][2]).toBe('shield');
    });
  });

  it('避難所レーンの障害物は shieldWarn で表示される', () => {
    const result = renderCascadeFrame({
      row: 5,
      obstacles: [0],
      fake: null,
      calcBf,
      shelterLanes: [0],
    });

    expect(result.segs[0][5]).toBe('shieldWarn');
  });

  it('接近時（ROWS-3 以降）に危険レーンを返す', () => {
    const result = renderCascadeFrame({
      row: ROWS - 2,
      obstacles: [1],
      fake: null,
      calcBf,
      shelterLanes: [],
    });

    expect(result.dangerLanes).toContain(1);
  });
});

describe('renderFinalFrame', () => {
  it('障害物レーンが全行 danger になる', () => {
    const result = renderFinalFrame({
      obstacles: [1],
      shelterLanes: [],
      restrictedLanes: [],
    });

    for (let r = 0; r < ROWS - 1; r++) {
      expect(result.segs[1][r]).toBe('danger');
    }
    // 最終行は impact
    expect(result.segs[1][ROWS - 1]).toBe('impact');
  });

  it('安全レーンに SAFE 表示が入る', () => {
    const result = renderFinalFrame({
      obstacles: [1],
      shelterLanes: [],
      restrictedLanes: [],
    });

    const mid = Math.floor(ROWS / 2);
    // レーン0とレーン2は安全
    expect(result.segs[0][mid]).toBe('safe');
    expect(result.texts[0][mid]).toBe('─SAFE─');
    expect(result.segs[2][mid]).toBe('safe');
  });

  it('避難所レーンに SHELTER 表示が入る', () => {
    const result = renderFinalFrame({
      obstacles: [1],
      shelterLanes: [0],
      restrictedLanes: [],
    });

    const mid = Math.floor(ROWS / 2);
    expect(result.segs[0][mid]).toBe('safe');
    expect(result.texts[0][mid]).toBe('SHELTER');
  });

  it('制限レーンには SAFE 表示が入らない', () => {
    const result = renderFinalFrame({
      obstacles: [1],
      shelterLanes: [],
      restrictedLanes: [0],
    });

    const mid = Math.floor(ROWS / 2);
    // レーン0 は制限 → safe にならない
    expect(result.segs[0][mid]).not.toBe('safe');
  });
});
