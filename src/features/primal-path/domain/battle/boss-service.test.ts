/**
 * boss-service のテスト
 */
import { resolveFinalBossKey, startFinalBoss, handleFinalBossKill } from './boss-service';
import { makeRun } from '../../__tests__/test-helpers';
import { DIFFS } from '../constants/difficulty';
import { BOSS_CHAIN_SCALE, BOSS, FINAL_BOSS_ORDER } from '../constants/battle';
import type { RunState } from '../types/game-state';

/** テスト用の最小 RunState を生成 */
function makeMinimalRun(overrides: Partial<RunState> = {}): RunState {
  const base: RunState = {
    hp: 80, mhp: 80, atk: 10, def: 2, cr: 0.05, aM: 1, dm: 1,
    cT: 0, cL: 0, cR: 0,
    al: [], evs: [], bE: 0, bb: 0,
    cB: 3, cBT: 'grassland', cW: 5, wpb: 4,
    bms: ['grassland', 'glacier', 'volcano'],
    bc: 3, di: 0, dd: { hm: 1, am: 1, em: 1, bm: 1, bb: 1 },
    log: [], wTurn: 0, btlCount: 12, eventCount: 0,
    dmgDealt: 0, dmgTaken: 0, maxHit: 0,
    en: null, rvU: 0,
    sk: { avl: [], cds: {}, bfs: [] },
    awoken: [], fe: null,
    saReq: 4, fReq: 5, evoN: 3, mxA: 3,
    tb: { bA: 0, bH: 0, bD: 0, rr: 0, bM: 0, iR: 0, fR: 0, aH: 0, aA: 0, cr: 0, sC: 0, rg: 0, rv: 0, aS: 0, eN: 0, fQ: 0, dM: 0, aQ: 0, rP: 0 },
    _fbk: '', _fPhase: 0, _wDmgBase: 0,
    isEndless: false, endlessWave: 0,
  } as unknown as RunState;
  return { ...base, ...overrides };
}

describe('domain/battle/boss-service', () => {
  describe('resolveFinalBossKey', () => {
    it('techが最高の場合ftを返す', () => {
      const run = makeRun({ cT: 5, cL: 3, cR: 2, fe: null });
      expect(resolveFinalBossKey(run)).toBe('ft');
    });

    it('覚醒属性が設定されている場合それに対応するキーを返す', () => {
      const run = makeRun({ fe: 'rit' });
      expect(resolveFinalBossKey(run)).toBe('fr');
    });
  });

  describe('startFinalBoss', () => {
    it('最終ボス戦を開始する', () => {
      const run = makeRun({ cT: 5, cL: 3, cR: 2, fe: null });
      const { nextRun, bossKey } = startFinalBoss(run);
      expect(bossKey).toBe('ft');
      expect(nextRun.cBT).toBe('final');
      expect(nextRun._fPhase).toBe(1);
      expect(nextRun.en).not.toBeNull();
    });
  });

  describe('handleFinalBossKill', () => {
    it('連戦フェーズが残っている場合は次のボスを出現させる', () => {
      const run = makeRun({ _fPhase: 1, _fbk: 'ft', dd: { ...makeRun().dd, bb: 3 } });
      run.en = { n: 'boss', hp: 0, mhp: 100, atk: 10, def: 0, bone: 10 };
      const { nextRun, gameWon } = handleFinalBossKill(run);
      expect(gameWon).toBe(false);
      expect(nextRun._fPhase).toBe(2);
      expect(nextRun.en).not.toBeNull();
    });

    it('最終フェーズ到達時にゲーム勝利を返す', () => {
      const run = makeRun({ _fPhase: 3, _fbk: 'ft', dd: { ...makeRun().dd, bb: 3 } });
      const { gameWon } = handleFinalBossKill(run);
      expect(gameWon).toBe(true);
    });
  });
});

describe('handleFinalBossKill（最終ボス連戦）', () => {
  describe('DIFFS のbb設定', () => {
    it('原始はbb=1', () => { expect(DIFFS[0].bb).toBe(1); });
    it('氷河期はbb=2', () => { expect(DIFFS[1].bb).toBe(2); });
    it('大災厄はbb=3', () => { expect(DIFFS[2].bb).toBe(3); });
    it('神話世界はbb=5', () => { expect(DIFFS[3].bb).toBe(5); });
  });

  describe('BOSS_CHAIN_SCALE 定数', () => {
    it('5段階のスケール倍率が定義されている', () => {
      expect(BOSS_CHAIN_SCALE).toEqual([1.0, 1.15, 1.3, 1.45, 1.6]);
    });
  });

  describe('新ボス(fa, fx)の存在確認', () => {
    it('天空の裁定者(fa)がBOSS定数に存在する', () => {
      expect(BOSS['fa']).toBeDefined();
      expect(BOSS['fa'].n).toBe('天空の裁定者');
      expect(BOSS['fa'].hp).toBe(350);
    });

    it('混沌の始祖龍(fx)がBOSS定数に存在する', () => {
      expect(BOSS['fx']).toBeDefined();
      expect(BOSS['fx'].n).toBe('混沌の始祖龍');
      expect(BOSS['fx'].hp).toBe(450);
    });
  });

  describe('FINAL_BOSS_ORDER の整合性', () => {
    it('ft/fl/fr それぞれの出現順テーブルが5体分定義されている', () => {
      expect(FINAL_BOSS_ORDER['ft']).toHaveLength(5);
      expect(FINAL_BOSS_ORDER['fl']).toHaveLength(5);
      expect(FINAL_BOSS_ORDER['fr']).toHaveLength(5);
    });

    it('各テーブルの先頭は初回ボスキーと一致する', () => {
      expect(FINAL_BOSS_ORDER['ft'][0]).toBe('ft');
      expect(FINAL_BOSS_ORDER['fl'][0]).toBe('fl');
      expect(FINAL_BOSS_ORDER['fr'][0]).toBe('fr');
    });

    it('各テーブルは全て異なるボスキーで構成されている', () => {
      for (const key of ['ft', 'fl', 'fr']) {
        const order = FINAL_BOSS_ORDER[key];
        expect(new Set(order).size).toBe(order.length);
      }
    });
  });

  describe('bb=1（原始）で即勝利', () => {
    it('_fPhase=1でbb=1の場合、gameWon=trueを返す', () => {
      // Arrange
      const run = makeRun({
        di: 0, dd: DIFFS[0], _fPhase: 1, _fbk: 'ft',
        cBT: 'final', cW: 5, wpb: 4,
        en: { n: '氷の神獣', hp: 0, mhp: 320, atk: 30, def: 7, bone: 10 },
      });

      // Act
      const result = handleFinalBossKill(run);

      // Assert
      expect(result.gameWon).toBe(true);
    });
  });

  describe('bb=2（氷河期）で2連戦', () => {
    it('1体目撃破で連戦継続（gameWon=false）', () => {
      // Arrange
      const run = makeRun({
        di: 1, dd: DIFFS[1], _fPhase: 1, _fbk: 'ft',
        hp: 60, mhp: 100, cBT: 'final', cW: 5, wpb: 4,
        en: { n: '氷の神獣', hp: 0, mhp: 320, atk: 30, def: 7, bone: 10 },
      });

      // Act
      const result = handleFinalBossKill(run);

      // Assert
      expect(result.gameWon).toBe(false);
      expect(result.nextRun._fPhase).toBe(2);
      expect(result.nextRun.en).not.toBeNull();
    });

    it('連戦で異なるボスが出現する', () => {
      // Arrange
      const run = makeRun({
        di: 1, dd: DIFFS[1], _fPhase: 1, _fbk: 'ft',
        hp: 60, mhp: 100, cBT: 'final', cW: 5, wpb: 4,
        en: { n: '氷の神獣', hp: 0, mhp: 320, atk: 30, def: 7, bone: 10 },
      });

      // Act
      const result = handleFinalBossKill(run);

      // Assert: ft の次は fl（FINAL_BOSS_ORDER['ft'][1]）
      expect(result.nextRun.en!.n).toBe(BOSS[FINAL_BOSS_ORDER['ft'][1]].n);
    });

    it('連戦継続時にHP8%回復する（アトリション）', () => {
      // Arrange
      const run = makeRun({
        di: 1, dd: DIFFS[1], _fPhase: 1, _fbk: 'ft',
        hp: 60, mhp: 100, cBT: 'final', cW: 5, wpb: 4,
        en: { n: '氷の神獣', hp: 0, mhp: 320, atk: 30, def: 7, bone: 10 },
      });

      // Act
      const result = handleFinalBossKill(run);

      // Assert: アトリションで連戦回復は8%。60 + 8（100の8%）= 68
      expect(result.nextRun.hp).toBe(68);
    });

    it('HP回復が最大HPを超えない', () => {
      // Arrange
      const run = makeRun({
        di: 1, dd: DIFFS[1], _fPhase: 1, _fbk: 'ft',
        hp: 95, mhp: 100, cBT: 'final', cW: 5, wpb: 4,
        en: { n: '氷の神獣', hp: 0, mhp: 320, atk: 30, def: 7, bone: 10 },
      });

      // Act
      const result = handleFinalBossKill(run);

      // Assert: 95 + 20 = 115 → clamp → 100
      expect(result.nextRun.hp).toBe(100);
    });

    it('2体目撃破で勝利', () => {
      // Arrange
      const run = makeRun({
        di: 1, dd: DIFFS[1], _fPhase: 2, _fbk: 'ft',
        hp: 40, mhp: 100, cBT: 'final', cW: 5, wpb: 4,
        en: { n: '大地の守護者', hp: 0, mhp: 400, atk: 24, def: 10, bone: 10 },
      });

      // Act
      const result = handleFinalBossKill(run);

      // Assert
      expect(result.gameWon).toBe(true);
    });
  });

  describe('bb=5（神話世界）で5連戦', () => {
    it('5連戦で全て異なるボスが出現し、5体目撃破で勝利', () => {
      // Arrange
      const dd = DIFFS[3];
      let run = makeRun({
        di: 3, dd, _fPhase: 1, _fbk: 'ft',
        hp: 200, mhp: 200, cBT: 'final', cW: 5, wpb: 4,
        en: { n: '氷の神獣', hp: 0, mhp: 320, atk: 30, def: 7, bone: 10 },
      });

      const bossNames: string[] = [run.en!.n];

      // 1体目→2体目
      const r1 = handleFinalBossKill(run);
      expect(r1.gameWon).toBe(false);
      expect(r1.nextRun._fPhase).toBe(2);
      bossNames.push(r1.nextRun.en!.n);

      // 2体目→3体目
      run = { ...r1.nextRun, en: { ...r1.nextRun.en!, hp: 0 } };
      const r2 = handleFinalBossKill(run);
      expect(r2.gameWon).toBe(false);
      expect(r2.nextRun._fPhase).toBe(3);
      bossNames.push(r2.nextRun.en!.n);

      // 3体目→4体目
      run = { ...r2.nextRun, en: { ...r2.nextRun.en!, hp: 0 } };
      const r3 = handleFinalBossKill(run);
      expect(r3.gameWon).toBe(false);
      expect(r3.nextRun._fPhase).toBe(4);
      bossNames.push(r3.nextRun.en!.n);

      // 4体目→5体目
      run = { ...r3.nextRun, en: { ...r3.nextRun.en!, hp: 0 } };
      const r4 = handleFinalBossKill(run);
      expect(r4.gameWon).toBe(false);
      expect(r4.nextRun._fPhase).toBe(5);
      bossNames.push(r4.nextRun.en!.n);

      // 5体目撃破→勝利
      run = { ...r4.nextRun, en: { ...r4.nextRun.en!, hp: 0 } };
      const r5 = handleFinalBossKill(run);
      expect(r5.gameWon).toBe(true);

      // 全て異なるボス名であることを確認（最初の1体 + 連戦4体 = 5体）
      expect(new Set(bossNames).size).toBe(5);
    });

    it('BOSS_CHAIN_SCALE がフェーズに応じて適用される', () => {
      // Arrange: Phase 1→2 遷移時
      const dd = DIFFS[3];
      const run = makeRun({
        di: 3, dd, _fPhase: 1, _fbk: 'ft',
        hp: 200, mhp: 200, cBT: 'final', cW: 5, wpb: 4,
        en: { n: '氷の神獣', hp: 0, mhp: 320, atk: 30, def: 7, bone: 10 },
      });

      // Act
      const result = handleFinalBossKill(run);
      const nextBossKey = FINAL_BOSS_ORDER['ft'][1]; // 'fl'
      const expectedHp = Math.floor(BOSS[nextBossKey].hp * dd.hm * BOSS_CHAIN_SCALE[1]);

      // Assert: スケーリングが正しい
      expect(result.nextRun.en!.hp).toBe(expectedHp);
    });
  });
});

describe('#1: fe 未設定でも最終ボスに進める', () => {
  it('resolveFinalBossKey は fe=null のとき最高 civ レベルで決定する', () => {
    const run = makeMinimalRun({ fe: null, cT: 5, cL: 3, cR: 2 });
    expect(resolveFinalBossKey(run)).toBe('ft');
  });

  it('resolveFinalBossKey は fe=bal のとき bal 用ボスキーを返す', () => {
    const run = makeMinimalRun({ fe: 'bal' as never });
    const key = resolveFinalBossKey(run);
    expect(key).toBeDefined();
    expect(BOSS[key]).toBeDefined();
  });
});
