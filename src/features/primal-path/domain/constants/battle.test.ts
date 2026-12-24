/**
 * battle のテスト
 */
import { ENM, BOSS, BOSS_CHAIN_SCALE, FINAL_BOSS_ORDER, SPEED_OPTS, WAVES_PER_BIOME } from './battle';

describe('ENM（通常敵テンプレート）', () => {
  it('全バイオームの敵テンプレートが定義されている', () => {
    expect(ENM).toHaveProperty('grassland');
    expect(ENM).toHaveProperty('glacier');
    expect(ENM).toHaveProperty('volcano');
  });

  it('各バイオームに複数の敵が存在する', () => {
    expect(ENM.grassland.length).toBeGreaterThanOrEqual(1);
    expect(ENM.glacier.length).toBeGreaterThanOrEqual(1);
    expect(ENM.volcano.length).toBeGreaterThanOrEqual(1);
  });
});

describe('BOSS（ボステンプレート）', () => {
  it('バイオームボスと最終ボスが定義されている', () => {
    expect(BOSS).toHaveProperty('grassland');
    expect(BOSS).toHaveProperty('glacier');
    expect(BOSS).toHaveProperty('volcano');
    expect(BOSS).toHaveProperty('ft');
    expect(BOSS).toHaveProperty('fx');
  });
});

describe('BOSS_CHAIN_SCALE（ボス連戦スケール）', () => {
  it('5段階のスケール倍率が定義されている', () => {
    expect(BOSS_CHAIN_SCALE).toHaveLength(5);
    expect(BOSS_CHAIN_SCALE[0]).toBe(1.0);
  });
});

describe('FINAL_BOSS_ORDER（最終ボス出現順）', () => {
  it('4つの初回ボスキー（tech/life/rit/bal）に対する出現順が定義されている', () => {
    expect(Object.keys(FINAL_BOSS_ORDER)).toHaveLength(4);
    expect(FINAL_BOSS_ORDER.ft).toHaveLength(5);
    expect(FINAL_BOSS_ORDER.fb).toHaveLength(5);
  });
});

describe('SPEED_OPTS（速度オプション）', () => {
  it('5段階の速度設定が定義されている', () => {
    expect(SPEED_OPTS).toHaveLength(5);
  });
});

describe('WAVES_PER_BIOME', () => {
  it('バイオームあたりのウェーブ数が定義されている', () => {
    expect(WAVES_PER_BIOME).toBe(4);
  });
});

describe('FB#7: ゆっくり速度オプション', () => {
  it('SPEED_OPTS の先頭に ×0.5（1500ms）が追加されている', () => {
    expect(SPEED_OPTS[0][0]).toBe('×0.5');
    expect(SPEED_OPTS[0][1]).toBe(1500);
  });

  it('既存の速度オプションが維持されている', () => {
    expect(SPEED_OPTS[1][0]).toBe('×1');
    expect(SPEED_OPTS[1][1]).toBe(750);
    expect(SPEED_OPTS[2][0]).toBe('×2');
    expect(SPEED_OPTS[2][1]).toBe(400);
  });
});

describe('#2: bal ルートの最終ボス', () => {
  it('FINAL_BOSS_ORDER に bal 用エントリが存在する', () => {
    expect(FINAL_BOSS_ORDER['fb']).toBeDefined();
    expect(FINAL_BOSS_ORDER['fb'].length).toBeGreaterThanOrEqual(1);
  });

  it('BOSS に bal 用の最終ボスが存在する', () => {
    expect(BOSS['fb']).toBeDefined();
    expect(BOSS['fb'].n).toBeTruthy();
  });
});
