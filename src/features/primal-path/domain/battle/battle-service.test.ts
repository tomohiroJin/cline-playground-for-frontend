/**
 * battle-service のテスト
 */
import { startBattle, afterBattle } from './battle-service';
import { RunStateBuilder } from '../../__tests__/helpers/run-state-builder';
import { makeRun } from '../../__tests__/test-helpers';
import { applyEvo } from '../evolution/evolution-service';
import type { Evolution } from '../types/evolution';
import { EVOS } from '../constants/evolution';
import { DIFFS } from '../constants/difficulty';

describe('domain/battle/battle-service', () => {
  describe('startBattle', () => {
    it('バトル開始時に敵が生成される', () => {
      // Arrange
      const run = RunStateBuilder.create()
        .withProgression({ cB: 1 })
        .withBattle({ cW: 0 })
        .build();

      // Act
      const result = startBattle(run, false);

      // Assert
      expect(result.en).not.toBeNull();
      expect(result.cW).toBe(1);
      expect(result.log).toEqual([]);
    });

    it('エンドレスモードでスケーリングが適用される', () => {
      // Arrange
      const run = RunStateBuilder.create()
        .withProgression({ cB: 1 })
        .withBattle({ cW: 0 })
        .withEndless({ isEndless: true, endlessWave: 2 })
        .withPlayer({ aM: 1 })
        .build();
      const normalRun = RunStateBuilder.create()
        .withProgression({ cB: 1 })
        .withBattle({ cW: 0 })
        .build();

      // Act
      const result = startBattle(run, false);
      const normalResult = startBattle(normalRun, false);

      // Assert
      expect(result.en).not.toBeNull();
      expect(result.en!.hp).toBeGreaterThan(normalResult.en!.hp);
    });

    it('チャレンジモードのenemyAtkMulが敵ATKに適用される', () => {
      // Arrange
      const run = RunStateBuilder.create()
        .withProgression({ cB: 1 })
        .withBattle({ cW: 0 })
        .withChallenge({ enemyAtkMul: 2.0 })
        .build();
      const normalRun = RunStateBuilder.create()
        .withProgression({ cB: 1 })
        .withBattle({ cW: 0 })
        .build();

      // Act
      const challengeResult = startBattle(run, false);
      const normalResult = startBattle(normalRun, false);

      // Assert: チャレンジの敵ATKがノーマルより高い
      expect(challengeResult.en!.atk).toBeGreaterThan(normalResult.en!.atk);
    });

    it('enemyAtkMul=1の場合は敵ATKに変更がない', () => {
      // Arrange
      const run = RunStateBuilder.create()
        .withProgression({ cB: 1 })
        .withBattle({ cW: 0 })
        .withChallenge({ enemyAtkMul: 1 })
        .build();
      const normalRun = RunStateBuilder.create()
        .withProgression({ cB: 1 })
        .withBattle({ cW: 0 })
        .build();

      // Act
      const result = startBattle(run, false);
      const normalResult = startBattle(normalRun, false);

      // Assert
      expect(result.en!.atk).toBe(normalResult.en!.atk);
    });

    it('ボス戦が発生する（cW > wpb）', () => {
      // Arrange: wpb=4, cW=4 → cW++で5 > 4 でボス
      const run = RunStateBuilder.create()
        .withProgression({ cB: 1 })
        .withBattle({ cW: 4, wpb: 4 })
        .build();

      // Act
      const result = startBattle(run, false);

      // Assert: ボスが生成される（cW=5 > wpb=4）
      expect(result.en).not.toBeNull();
      expect(result.cW).toBe(5);
    });

    it('wDmg/wTurn/logがリセットされる', () => {
      // Arrange
      const run = RunStateBuilder.create()
        .withProgression({ cB: 1 })
        .withBattle({ cW: 0 })
        .withStats({ wDmg: 100, wTurn: 10 })
        .withMeta({ log: [{ x: 'テスト', c: '#fff' }] })
        .build();

      // Act
      const result = startBattle(run, false);

      // Assert
      expect(result.wDmg).toBe(0);
      expect(result.wTurn).toBe(0);
      expect(result.log).toEqual([]);
    });
  });

  describe('afterBattle', () => {
    it('通常敵撃破時にバイオームクリアしない', () => {
      // Arrange
      const run = RunStateBuilder.create()
        .withBattle({ cW: 2, wpb: 4 })
        .build();

      // Act
      const { nextRun, biomeCleared } = afterBattle(run);

      // Assert
      expect(biomeCleared).toBe(false);
      expect(nextRun.btlCount).toBe(1);
    });

    it('ボス撃破時にバイオームクリアしHPが回復する', () => {
      // Arrange
      const run = RunStateBuilder.create()
        .withBattle({ cW: 5, wpb: 4 })
        .withPlayer({ hp: 50, mhp: 100 })
        .build();

      // Act
      const { nextRun, biomeCleared } = afterBattle(run);

      // Assert
      expect(biomeCleared).toBe(true);
      expect(nextRun.bc).toBe(1);
      expect(nextRun.cW).toBe(0);
      // アトリション: ボス撃破回復は +8%。min(50 + floor(100*0.08), 100) = 58
      expect(nextRun.hp).toBe(58);
    });

    it('ボス撃破時のHP回復はmhpを超えない', () => {
      // Arrange
      const run = RunStateBuilder.create()
        .withBattle({ cW: 5, wpb: 4 })
        .withPlayer({ hp: 95, mhp: 100 })
        .build();

      // Act
      const { nextRun } = afterBattle(run);

      // Assert: 95 + 20 = 115 だが mhp=100 でクランプ
      expect(nextRun.hp).toBe(100);
    });

    it('スキルクールダウンがデクリメントされる', () => {
      // Arrange
      const run = RunStateBuilder.create()
        .withBattle({ cW: 2, wpb: 4 })
        .withSkills({ sk: { avl: ['fB'], cds: { fB: 3 }, bfs: [] } })
        .build();

      // Act
      const { nextRun } = afterBattle(run);

      // Assert
      expect(nextRun.sk.cds.fB).toBe(2);
    });
  });
});

describe('startBattle の事前条件', () => {
  it('HP が負の状態で呼び出すと事前条件違反', () => {
    const run = makeRun({ hp: -1, mhp: 100 });
    expect(() => startBattle(run, false)).toThrow(/HP/);
  });

  it('正常な状態では事前条件が通る', () => {
    const run = makeRun({ hp: 50, mhp: 100 });
    expect(() => startBattle(run, false)).not.toThrow();
  });
});

describe('startBattle biome scaling', () => {
  it('1番目のバイオーム(cB=0)は敵が弱めにスケーリングされる', () => {
    const run = makeRun({ cB: 0, cBT: 'grassland', cW: 0, wpb: 4, bc: 0 });
    const result = startBattle(run, false);
    // biomeScale = 0.75 + 0*0.25 = 0.75, scale = 0.75 + 0*0.25 = 0.75
    expect(result.en).not.toBeNull();
    const enB0 = result.en!;

    const run2 = makeRun({ cB: 1, cBT: 'grassland', cW: 0, wpb: 4, bc: 0 });
    const result2 = startBattle(run2, false);
    // biomeScale = 0.75 + 1*0.25 = 1.0, scale = 1.0
    const enB1 = result2.en!;

    expect(enB0.hp).toBeLessThan(enB1.hp);
    expect(enB0.atk).toBeLessThanOrEqual(enB1.atk);
  });

  it('3番目のバイオーム(cB=2)は敵が強めにスケーリングされる', () => {
    const run = makeRun({ cB: 2, cBT: 'grassland', cW: 0, wpb: 4, bc: 0 });
    const result = startBattle(run, false);
    // biomeScale = 0.75 + 2*0.25 = 1.25, scale = 1.25
    const enB2 = result.en!;

    const run1 = makeRun({ cB: 1, cBT: 'grassland', cW: 0, wpb: 4, bc: 0 });
    const result1 = startBattle(run1, false);
    // biomeScale = 1.0, scale = 1.0
    const enB1 = result1.en!;

    expect(enB2.hp).toBeGreaterThan(enB1.hp);
    expect(enB2.atk).toBeGreaterThanOrEqual(enB1.atk);
  });

  it('bcによる進行スケーリングとバイオームスケーリングが組み合わさる', () => {
    const run = makeRun({ cB: 0, cBT: 'grassland', cW: 0, wpb: 4, bc: 2 });
    const result = startBattle(run, false);
    // biomeScale = 0.75, scale = 0.75 + 2*0.25 = 1.25
    const en = result.en!;

    const runNoBC = makeRun({ cB: 0, cBT: 'grassland', cW: 0, wpb: 4, bc: 0 });
    const resultNoBC = startBattle(runNoBC, false);
    // scale = 0.75
    const enNoBC = resultNoBC.en!;

    expect(en.hp).toBeGreaterThan(enNoBC.hp);
  });
});

describe('血の契約: applyEvo → startBattle 結合テスト', () => {
  const bloodPact = EVOS.find(e => e.n === '血の契約') as Evolution;

  it('applyEvo → startBattle でHP半減が維持される', () => {
    // Arrange
    const run = makeRun({ hp: 80, mhp: 80, atk: 10, aM: 1 });

    // Act: 進化適用 → 戦闘開始
    const { nextRun } = applyEvo(run, bloodPact, Math.random);
    const battleRun = startBattle(nextRun, false);

    // Assert: startBattle 後もHP半減が維持される
    expect(battleRun.mhp).toBe(40);
    expect(battleRun.hp).toBe(40);
    expect(battleRun.aM).toBe(2);
    // 敵が生成されている
    expect(battleRun.en).not.toBeNull();
  });

  it('ダメージ状態から applyEvo → startBattle でHP半減が維持される', () => {
    // Arrange: HP30/80
    const run = makeRun({ hp: 30, mhp: 80, atk: 10, aM: 1 });

    // Act
    const { nextRun } = applyEvo(run, bloodPact, Math.random);
    const battleRun = startBattle(nextRun, false);

    // Assert: mhp=40, hp=min(30,40)=30
    expect(battleRun.mhp).toBe(40);
    expect(battleRun.hp).toBe(30);
  });

  it('連続2回の進化適用 → startBattle でステートが正しい', () => {
    // Arrange: 最初に通常進化を適用してから血の契約を適用
    const normalEvo: Evolution = { n: 'テスト', d: 'ATK+5', t: 'tech', r: 0, e: { atk: 5 } };
    const run = makeRun({ hp: 80, mhp: 80, atk: 8, aM: 1 });

    // Act: 通常進化 → 血の契約 → 戦闘開始
    const { nextRun: r1 } = applyEvo(run, normalEvo, Math.random);
    const { nextRun: r2 } = applyEvo(r1, bloodPact, Math.random);
    const battleRun = startBattle(r2, false);

    // Assert
    expect(battleRun.mhp).toBe(40);   // 80 → 半減 → 40
    expect(battleRun.hp).toBe(40);
    expect(battleRun.atk).toBe(13);    // 8 + 5 = 13
    expect(battleRun.aM).toBe(2);
  });

  it('afterBattle → 次の進化で血の契約を適用してもHP半減が正しい', () => {
    // Arrange: 戦闘後の状態を模擬（ダメージを受けた状態）
    const run = makeRun({
      hp: 60, mhp: 80, atk: 10, aM: 1,
      cW: 2, en: { n: 'test', hp: 0, mhp: 20, atk: 5, def: 0, bone: 1 },
    });

    // Act: 戦闘終了 → 血の契約選択 → 次の戦闘開始
    const { nextRun: afterRun } = afterBattle(run);
    const { nextRun: evoRun } = applyEvo(afterRun, bloodPact, Math.random);
    const battleRun = startBattle(evoRun, false);

    // Assert
    expect(battleRun.mhp).toBe(40);
    expect(battleRun.hp).toBe(40);   // min(60, 40) = 40
    expect(battleRun.aM).toBe(2);
  });
});

describe('afterBattle（通常ボス連戦撤去後）', () => {
  it('ボス撃破で即biomeCleared=trueを返す', () => {
    // Arrange: ボス戦（cW > wpb）
    const run = makeRun({
      di: 0, dd: DIFFS[0],
      cW: 5, wpb: 4, bc: 0,
      hp: 80, mhp: 80,
      en: { n: 'サーベルタイガー', hp: 0, mhp: 120, atk: 14, def: 3, bone: 5 },
    });

    // Act
    const result = afterBattle(run);

    // Assert
    expect(result.biomeCleared).toBe(true);
    expect(result.nextRun.bc).toBe(1);
  });

  it('通常敵撃破時はbiomeCleared=false', () => {
    // Arrange: 通常敵（cW <= wpb）
    const run = makeRun({
      di: 1, dd: DIFFS[1],
      cW: 3, wpb: 4, bc: 0,
      en: { n: '雪狼', hp: 0, mhp: 38, atk: 8, def: 2, bone: 2 },
    });

    // Act
    const result = afterBattle(run);

    // Assert
    expect(result.biomeCleared).toBe(false);
  });

  it('高難易度でもボス撃破で即バイオームクリア（bossChainContinueなし）', () => {
    // Arrange: 神話世界（bb=5）でもバイオームボスは1体
    const run = makeRun({
      di: 3, dd: DIFFS[3],
      cW: 5, wpb: 4, bc: 0,
      hp: 80, mhp: 80,
      en: { n: 'サーベルタイガー', hp: 0, mhp: 120, atk: 14, def: 3, bone: 5 },
    });

    // Act
    const result = afterBattle(run);

    // Assert: 即クリア、bossChainContinue プロパティは存在しない
    expect(result.biomeCleared).toBe(true);
    expect('bossChainContinue' in result).toBe(false);
  });
});

describe('エンドレスモード aM 反映統合テスト', () => {
  it('aM=2 のエンドレスモードでは aM=1 より敵が強い', () => {
    // Arrange: aM=1 のエンドレスラン
    const runAM1 = makeRun({
      isEndless: true, endlessWave: 3, aM: 1,
      cBT: 'grassland', cW: 0, cB: 1,
    });
    // Arrange: aM=2 のエンドレスラン（血の契約使用）
    const runAM2 = makeRun({
      isEndless: true, endlessWave: 3, aM: 2,
      cBT: 'grassland', cW: 0, cB: 1,
    });

    // Act
    const battleAM1 = startBattle(runAM1, false);
    const battleAM2 = startBattle(runAM2, false);

    // Assert: aM=2 の方が敵HP/ATKが高い
    expect(battleAM2.en!.hp).toBeGreaterThan(battleAM1.en!.hp);
    expect(battleAM2.en!.atk).toBeGreaterThan(battleAM1.en!.atk);
  });

  it('非エンドレスモードでは aM が敵スケーリングに影響しない', () => {
    // Arrange: 非エンドレスモードの aM=1 と aM=2
    const runAM1 = makeRun({
      isEndless: false, aM: 1,
      cBT: 'grassland', cW: 0, cB: 1,
    });
    const runAM2 = makeRun({
      isEndless: false, aM: 2,
      cBT: 'grassland', cW: 0, cB: 1,
    });

    // Act
    const battleAM1 = startBattle(runAM1, false);
    const battleAM2 = startBattle(runAM2, false);

    // Assert: 非エンドレスでは敵ステータスが同じ
    expect(battleAM2.en!.hp).toBe(battleAM1.en!.hp);
    expect(battleAM2.en!.atk).toBe(battleAM1.en!.atk);
  });
});

describe('afterBattle — 種火の踏破フック', () => {
  it('ボス撃破でバイオームクリア時、種火スケールが適用される', () => {
    // cW > wpb でボス撃破扱い → bc++ とスケール適用
    const base = makeRun({
      cW: 5, wpb: 4, bc: 0, atk: 100, def: 10, mhp: 200, hp: 100,
      totemId: 'ember', emberBase: { atk: 100, def: 10, mhp: 200 },
    });
    const { nextRun, biomeCleared } = afterBattle(base);
    expect(biomeCleared).toBe(true);
    expect(nextRun.bc).toBe(1);
    expect(nextRun.atk).toBe(145); // 種火スケール +45
    expect(nextRun.mhp).toBe(290); // 種火スケール +90
    // hp: ember 100+Δmhp(90)=190 → ボス回復 floor(290×0.08)=23 → min(190+23,290)=213（アトリション）
    expect(nextRun.hp).toBe(213);
  });

  it('種火以外ではボス撃破時もステは変化しない（bc のみ増加）', () => {
    const base = makeRun({ cW: 5, wpb: 4, bc: 0, atk: 100, mhp: 200, hp: 100, totemId: 'blood' });
    const { nextRun } = afterBattle(base);
    expect(nextRun.bc).toBe(1);
    expect(nextRun.atk).toBe(100);
  });
});
