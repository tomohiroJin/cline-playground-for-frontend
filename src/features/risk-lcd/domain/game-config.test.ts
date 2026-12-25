import type { GameState, RuntimeStageConfig } from './types';
import { MODS, PERKS } from './game-config';
import { rand } from '../infrastructure/random';
import { mergeStyles } from './style-merge';

/** パークの効果が触る項目だけを持つゲーム状態を作る */
function createPerkTarget(overrides: Partial<GameState> = {}): GameState {
  return {
    st: mergeStyles(['standard']),
    shields: 0,
    scoreMult: 1,
    comboBonus: 0,
    slowMod: 0,
    speedMod: 0,
    revive: 0,
    bfAdj: 0,
    bfAdjLane: -1,
    bfAdjExtra: 0,
    ...overrides,
  } as GameState;
}

/** 指定したパークを適用した後の状態を返す */
function applyPerk(id: string, overrides?: Partial<GameState>): GameState {
  const perk = PERKS.find(p => p.id === id);
  if (!perk) throw new Error(`パークがありません: ${id}`);
  const state = createPerkTarget(overrides);
  perk.fn(state, rand);
  return state;
}

/** 指定したモディファイアを適用した後のステージ設定を返す */
function applyMod(id: string): RuntimeStageConfig {
  const mod = MODS.find(m => m.id === id);
  if (!mod) throw new Error(`モディファイアがありません: ${id}`);
  const cfg: RuntimeStageConfig = { cy: 10, spd: 2200, si: 1, fk: false };
  mod.fn(cfg);
  return cfg;
}

describe('PERKS の効果', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('鷹の目は予告の開始行を1段早める', () => {
    expect(applyPerk('vis_up').bfAdj).toBe(-1);
  });

  it('欲深き者はスコア倍率を1.3倍にする', () => {
    expect(applyPerk('score_up', { scoreMult: 2 }).scoreMult).toBeCloseTo(2.6);
  });

  it('連鎖増幅はコンボ倍率に0.5を足す', () => {
    expect(applyPerk('combo_up').comboBonus).toBe(0.5);
  });

  it('緊急防壁は今のシールドと初期シールドを1つずつ増やす', () => {
    const state = applyPerk('shield', { shields: 1 });
    expect(state.shields).toBe(2);
    expect(state.st.sh).toBe(1);
  });

  it('時の砂は減速を0.15足す', () => {
    expect(applyPerk('slow').slowMod).toBeCloseTo(0.15);
  });

  it('不屈の魂は復活を1回増やす', () => {
    expect(applyPerk('heal').revive).toBe(1);
  });

  it('高倍強化は最大倍率のレーンだけを2倍にする', () => {
    expect(applyPerk('right_x2').st.mu).toEqual([1, 2, 8]);
  });

  it('安全投資は最低倍率のレーンだけを2倍にする', () => {
    expect(applyPerk('left_x2').st.mu).toEqual([2, 2, 4]);
  });

  it('安全投資は倍率0のレーンを対象にしない', () => {
    const st = { ...mergeStyles(['standard']), mu: [0, 2, 4] };
    expect(applyPerk('left_x2', { st }).st.mu).toEqual([0, 4, 4]);
  });

  it('ギャンブラーはスコア1.8倍と引き換えに予告を1段遅らせる', () => {
    const state = applyPerk('gamble');
    expect(state.scoreMult).toBeCloseTo(1.8);
    expect(state.bfAdj).toBe(1);
  });

  it('加速報酬は速度を上げてスコアを1.5倍にする', () => {
    const state = applyPerk('speed_score');
    expect(state.speedMod).toBeCloseTo(-0.2);
    expect(state.scoreMult).toBeCloseTo(1.5);
  });

  it('盲目の道は乱数で選んだ1レーンの予告を3段遅らせる', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.99);
    const state = applyPerk('blind_any');
    expect(state.bfAdjLane).toBe(2);
    expect(state.bfAdjExtra).toBe(3);
    expect(state.scoreMult).toBeCloseTo(1.4);
  });

  it('狭路は避難所でないレーンの1つを避難所にする', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const st = { ...mergeStyles(['standard']), sf: [0] };
    const state = applyPerk('narrow', { st });
    expect(state.st.sf).toEqual([0, 1]);
    expect(state.scoreMult).toBeCloseTo(1.6);
  });

  it('狭路は空きレーンが1つ以下なら避難所を増やさず1.3倍にとどめる', () => {
    const st = { ...mergeStyles(['standard']), sf: [0, 2] };
    const state = applyPerk('narrow', { st });
    expect(state.st.sf).toEqual([0, 2]);
    expect(state.scoreMult).toBeCloseTo(1.3);
  });
});

describe('MODS の効果', () => {
  it('DOUBLE THREAT は2つ目の障害の確率を0.5上げる', () => {
    expect(applyMod('double')._dblChance).toBe(0.5);
  });

  it('RUSH HOUR はビートの間隔を0.8倍に縮める', () => {
    expect(applyMod('rush').spd).toBe(1760);
  });

  it('BONUS ROUND は得点を2倍にする', () => {
    expect(applyMod('bonus')._scoreMod).toBe(2);
  });

  it('FOG OF WAR は予告を1段遅らせる', () => {
    expect(applyMod('fog')._fogShift).toBe(1);
  });

  it('CALM BEFORE STORM は間隔を1.15倍に延ばし終盤の加速を有効にする', () => {
    const cfg = applyMod('calm');
    expect(cfg.spd).toBe(Math.floor(2200 * 1.15));
    expect(cfg._calm).toBe(true);
  });
});
