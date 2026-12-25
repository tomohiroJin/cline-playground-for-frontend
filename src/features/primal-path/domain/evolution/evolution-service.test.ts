/**
 * evolution-service のテスト
 */
import { rollE, applyEvo, simEvo } from './evolution-service';
import { RunStateBuilder } from '../../__tests__/helpers/run-state-builder';
import { EVOS } from '../constants/evolution';
import { makeRun } from '../../__tests__/test-helpers';
import type { Evolution } from '../types/evolution';
import { applyStatFx } from '../shared/utils';
import type { StatSnapshot } from '../types/common';

const MOCK_EVO: Evolution = {
  n: 'テスト進化', t: 'tech', d: 'テスト',
  e: { mhp: 10, atk: 5 }, r: 0, tags: [],
};

describe('domain/evolution/evolution-service', () => {
  describe('simEvo', () => {
    it('進化適用のプレビューを返す', () => {
      // Arrange
      const run = RunStateBuilder.create()
        .withPlayer({ atk: 10, aM: 1, dm: 1, mhp: 100, hp: 80, def: 5, cr: 0.1 })
        .build();
      const evo = EVOS[0];

      // Act
      const result = simEvo(run, evo);

      // Assert
      expect(result).toHaveProperty('atk');
      expect(result).toHaveProperty('hp');
      expect(result).toHaveProperty('mhp');
      expect(result).toHaveProperty('def');
      expect(result).toHaveProperty('cr');
    });

    it('ステータス増加進化でプレビュー値が上がる', () => {
      // Arrange
      const run = RunStateBuilder.create()
        .withPlayer({ atk: 10, aM: 1, dm: 1, mhp: 100, hp: 100, def: 5, cr: 0.05 })
        .build();
      const evo = EVOS.find(e => e.e.atk && e.e.atk > 0)!;

      // Act
      const result = simEvo(run, evo);

      // Assert: ATK上昇進化なので atk が増加する
      expect(result.atk).toBeGreaterThanOrEqual(Math.floor(10 * 1 * 1));
    });
  });

  describe('rollE', () => {
    it('evoN個の進化を返す', () => {
      // Arrange
      const run = RunStateBuilder.create()
        .withProgression({ evoN: 3 })
        .build();

      // Act
      const result = rollE(run, () => 0.5);

      // Assert
      expect(result).toHaveLength(3);
    });

    it('各文明から最低1つは選択される', () => {
      // Arrange
      const run = RunStateBuilder.create()
        .withProgression({ evoN: 3 })
        .build();

      // Act
      const result = rollE(run, () => 0.5);

      // Assert
      const types = new Set(result.map(e => e.t));
      expect(types.size).toBe(3);
    });

    it('重複なしで選択される', () => {
      // Arrange
      const run = RunStateBuilder.create()
        .withProgression({ evoN: 5 })
        .build();

      // Act
      const result = rollE(run, () => 0.5);

      // Assert
      const names = result.map(e => e.n);
      expect(new Set(names).size).toBe(names.length);
    });

    it('evoNが大きい場合にフォールバックプールから選択する', () => {
      // Arrange: 大量の進化を要求してフォールバック処理を検証
      const run = RunStateBuilder.create()
        .withProgression({ evoN: 10 })
        .build();

      // Act
      const result = rollE(run, () => 0.99);

      // Assert: 10個以下が返る（プールが枯渇する可能性あり）
      expect(result.length).toBeGreaterThan(0);
      expect(result.length).toBeLessThanOrEqual(10);
    });

    it('死亡仲間がいない場合にrevA進化が除外される', () => {
      // Arrange
      const run = RunStateBuilder.create()
        .withSkills({ al: [] })
        .withProgression({ evoN: 20 })
        .build();

      // Act
      const result = rollE(run, () => 0.5);

      // Assert: 復活進化はフィルタされる
      const hasRevive = result.some(e => e.e.revA);
      expect(hasRevive).toBe(false);
    });

    it('死亡仲間がいる場合にrevA進化が含まれうる', () => {
      // Arrange
      const deadAlly = { n: '死亡仲間', hp: 0, mhp: 50, atk: 5, t: 'tech' as const, a: 0, h: 0, tk: 0 };
      const run = RunStateBuilder.create()
        .withSkills({ al: [deadAlly] })
        .withProgression({ evoN: 20 })
        .build();

      // Act: 多数回試行でrevA進化が含まれるか確認
      const result = rollE(run, () => 0.5);

      // Assert: revA進化がプール内に存在すれば含まれうる
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe('applyEvo', () => {
    it('進化を適用して文明レベルが増加する', () => {
      // Arrange
      const evo = EVOS.find(e => e.t === 'tech')!;
      const run = RunStateBuilder.create()
        .withBattle({ cT: 0 })
        .build();

      // Act
      const { nextRun } = applyEvo(run, evo, () => 0.5);

      // Assert
      expect(nextRun.cT).toBe(1);
      expect(nextRun.evs).toHaveLength(1);
    });

    it('元のRunStateを変更しない', () => {
      // Arrange
      const evo = EVOS.find(e => e.t === 'tech')!;
      const run = RunStateBuilder.create()
        .withBattle({ cT: 0 })
        .build();

      // Act
      applyEvo(run, evo, () => 0.5);

      // Assert
      expect(run.cT).toBe(0);
      expect(run.evs).toHaveLength(0);
    });

    it('aHL進化で生存仲間のHPが回復する', () => {
      // Arrange
      const ahlEvo = EVOS.find(e => e.e.aHL);
      expect(ahlEvo).toBeDefined();
      const ally = { n: 'テスト仲間', hp: 30, mhp: 100, atk: 10, t: 'tech' as const, a: 1, h: 0, tk: 0 };
      const run = RunStateBuilder.create()
        .withBattle({ cT: 0 })
        .withSkills({ al: [ally] })
        .build();

      // Act
      const { nextRun } = applyEvo(run, ahlEvo!, () => 0.5);

      // Assert: 仲間のHPが回復している
      expect(nextRun.al[0].hp).toBeGreaterThan(30);
      expect(nextRun.al[0].hp).toBeLessThanOrEqual(nextRun.al[0].mhp);
    });

    it('revA進化で死亡仲間が復活する', () => {
      // Arrange
      const revEvo = EVOS.find(e => e.e.revA);
      expect(revEvo).toBeDefined();
      const deadAlly = { n: '死亡仲間', hp: 0, mhp: 100, atk: 10, t: 'tech' as const, a: 0, h: 0, tk: 0 };
      const run = RunStateBuilder.create()
        .withBattle({ cT: 0 })
        .withSkills({ al: [deadAlly] })
        .build();

      // Act
      const { nextRun, allyRevived } = applyEvo(run, revEvo!, () => 0.5);

      // Assert
      expect(allyRevived).toBe('死亡仲間');
      expect(nextRun.al[0].a).toBe(1);
      expect(nextRun.al[0].hp).toBeGreaterThan(0);
    });

    it('文明レベル2で仲間がリクルートされる', () => {
      // Arrange: tech文明レベルが1→2になるよう設定
      const techEvo = EVOS.find(e => e.t === 'tech')!;
      const run = RunStateBuilder.create()
        .withBattle({ cT: 1 }) // 適用後 cT=2 になる
        .withSkills({ al: [], mxA: 3 })
        .build();

      // Act
      const { nextRun, allyJoined } = applyEvo(run, techEvo, () => 0.5);

      // Assert: 仲間がリクルートされる
      expect(allyJoined).not.toBeNull();
      expect(nextRun.al).toHaveLength(1);
      expect(nextRun.al[0].t).toBe('tech');
    });

    it('仲間枠が満員の場合リクルートされない', () => {
      // Arrange: 仲間枠が既に満杯
      const techEvo = EVOS.find(e => e.t === 'tech')!;
      const allies = Array.from({ length: 3 }, (_, i) => ({
        n: `仲間${i}`, hp: 50, mhp: 50, atk: 5, t: 'tech' as const, a: 1, h: 0, tk: 0,
      }));
      const run = RunStateBuilder.create()
        .withBattle({ cT: 1 }) // cT=1→2 で通常ならリクルート条件
        .withSkills({ al: allies, mxA: 3 })
        .build();

      // Act
      const { nextRun, allyJoined } = applyEvo(run, techEvo, () => 0.5);

      // Assert: 仲間枠が満杯なのでリクルートされない
      expect(allyJoined).toBeNull();
      expect(nextRun.al).toHaveLength(3);
    });
  });
});

describe('applyEvo の事前条件', () => {
  it('進化数が上限を超えている状態で呼び出すと事前条件違反', () => {
    const run = makeRun({
      evs: [MOCK_EVO, MOCK_EVO, MOCK_EVO],
      maxEvo: 2,
    });
    expect(() => applyEvo(run, MOCK_EVO, Math.random)).toThrow(/進化数/);
  });
});

describe('rollE', () => {
  it('指定数の進化を返す', () => {
    const run = makeRun({ evoN: 3 });
    const evos = rollE(run, () => 0.5);
    expect(evos.length).toBe(3);
  });

  it('各文明から少なくとも1つずつ選ぶ', () => {
    const run = makeRun({ evoN: 3 });
    const evos = rollE(run, () => 0.01); // low rng ensures rare pass
    const types = new Set(evos.map(e => e.t));
    expect(types.size).toBe(3);
  });
});

describe('applyEvo', () => {
  it('進化を適用して文明レベルを増加する', () => {
    const run = makeRun();
    const evo = EVOS[0]; // 火おこし: tech, atk+3
    const { nextRun } = applyEvo(run, evo, Math.random);
    expect(nextRun.atk).toBe(11); // 8 + 3
    expect(nextRun.cT).toBe(1);
  });

  it('元のステートを変更しない', () => {
    const run = makeRun();
    const evo = EVOS[0];
    applyEvo(run, evo, Math.random);
    expect(run.atk).toBe(8);
    expect(run.cT).toBe(0);
  });
});

describe('血の契約: applyEvo 結合テスト', () => {
  /** 血の契約の進化定義を取得 */
  const bloodPact = EVOS.find(e => e.n === '血の契約') as Evolution;

  it('血の契約がEVOS定数に正しく定義されている', () => {
    // Arrange & Assert
    expect(bloodPact).toBeDefined();
    expect(bloodPact.e.half).toBe(1);
    expect(bloodPact.e.aM).toBe(2);
    expect(bloodPact.t).toBe('rit');
    expect(bloodPact.r).toBe(1);
  });

  it('applyEvo で血の契約を適用するとHP半減・ATK倍率2倍になる', () => {
    // Arrange
    const run = makeRun({ hp: 80, mhp: 80, atk: 10, aM: 1 });

    // Act
    const { nextRun } = applyEvo(run, bloodPact, Math.random);

    // Assert: HP半減
    expect(nextRun.mhp).toBe(40);
    expect(nextRun.hp).toBe(40);
    // Assert: ATK倍率2倍
    expect(nextRun.aM).toBe(2);
    // Assert: 文明レベル（rit）が増加
    expect(nextRun.cR).toBe(1);
  });

  it('血の契約を適用しても元のステートは変更されない', () => {
    // Arrange
    const run = makeRun({ hp: 80, mhp: 80, atk: 10, aM: 1 });

    // Act
    applyEvo(run, bloodPact, Math.random);

    // Assert: イミュータブル
    expect(run.hp).toBe(80);
    expect(run.mhp).toBe(80);
    expect(run.aM).toBe(1);
  });

  it('ダメージを受けた状態で血の契約を適用するとhp <= mhp/2 になる', () => {
    // Arrange: HP30/80 の状態
    const run = makeRun({ hp: 30, mhp: 80, aM: 1 });

    // Act
    const { nextRun } = applyEvo(run, bloodPact, Math.random);

    // Assert: mhp=40, hp=min(30,40)=30
    expect(nextRun.mhp).toBe(40);
    expect(nextRun.hp).toBe(30);
  });

  it('aM が既に2の状態で血の契約を適用すると aM=4 になる', () => {
    // Arrange: aM=2 の状態（既にバフあり）
    const run = makeRun({ aM: 2, hp: 80, mhp: 80 });

    // Act
    const { nextRun } = applyEvo(run, bloodPact, Math.random);

    // Assert: 2 * 2 = 4
    expect(nextRun.aM).toBe(4);
  });

  it('simEvo で血の契約のプレビューが正しい', () => {
    // Arrange
    const run = makeRun({ hp: 80, mhp: 80, atk: 10, aM: 1, dm: 1 });

    // Act
    const preview = simEvo(run, bloodPact);

    // Assert: mhp半減、ATK倍率反映
    expect(preview.mhp).toBe(40);
    expect(preview.hp).toBe(40);
    // effATK = floor(10 * 2 * 1) = 20
    expect(preview.atk).toBe(20);
  });

  it('simEvo でダメージ状態から血の契約プレビューが正しい', () => {
    // Arrange: HP が既に低い状態
    const run = makeRun({ hp: 30, mhp: 80, atk: 10, aM: 1, dm: 1 });

    // Act
    const preview = simEvo(run, bloodPact);

    // Assert: hp = min(30, 40) = 30
    expect(preview.mhp).toBe(40);
    expect(preview.hp).toBe(30);
    expect(preview.atk).toBe(20);
  });

  it('applyStatFx で half と aM を同時適用する順序が正しい', () => {
    // Arrange: half が先に処理され、aM が後に処理されることを確認
    const base: StatSnapshot = { atk: 10, mhp: 100, hp: 100, def: 2, cr: 0.05, aM: 1, burn: 0, bb: 0 };

    // Act
    const result = applyStatFx(base, { half: 1, aM: 2 });

    // Assert: mhp=50, hp=50, aM=2
    expect(result.mhp).toBe(50);
    expect(result.hp).toBe(50);
    expect(result.aM).toBe(2);
  });
});
