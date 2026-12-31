/**
 * tick-phases のテスト
 */
import { tick } from './tick-phases';
import { makeRun } from '../../__tests__/test-helpers';
import { TB_DEFAULTS } from '../constants/tree';
import type { Evolution, SynergyTag } from '../types/evolution';
import { applyEvo } from '../evolution/evolution-service';
import { EVOS } from '../constants/evolution';

/** タグ付き進化を生成する */
function mkEvo(tags: SynergyTag[]): Evolution {
  return { n: 'test', d: 'test', t: 'tech', r: 0, e: { atk: 1 }, tags };
}

describe('domain/battle/tick-phases', () => {
  describe('tick', () => {
    it('敵がいない場合は何もせずに返す', () => {
      const run = makeRun({ en: null });
      const result = tick(run, false, () => 0.5);
      expect(result.events).toEqual([]);
    });

    it('1ターンの戦闘でターン数が増加する', () => {
      const run = makeRun({
        en: { n: 'test', hp: 1000, mhp: 1000, atk: 1, def: 0, bone: 1 },
        atk: 10, aM: 1, dm: 1,
      });
      const result = tick(run, false, () => 0.5);
      expect(result.nextRun.turn).toBe(1);
      expect(result.nextRun.wTurn).toBe(1);
    });

    it('敵を倒した場合にenemy_killedイベントが発生する', () => {
      const run = makeRun({
        en: { n: 'weak', hp: 1, mhp: 1, atk: 1, def: 0, bone: 5 },
        atk: 100, aM: 1, dm: 1,
      });
      const result = tick(run, false, () => 0.5);
      expect(result.events.some(e => e.type === 'enemy_killed')).toBe(true);
      expect(result.nextRun.kills).toBe(1);
    });

    it('最終ボスモードで敵を倒した場合にfinal_boss_killedイベントが発生する', () => {
      const run = makeRun({
        en: { n: 'boss', hp: 1, mhp: 1, atk: 1, def: 0, bone: 10 },
        atk: 100, aM: 1, dm: 1,
      });
      const result = tick(run, true, () => 0.5);
      expect(result.events.some(e => e.type === 'final_boss_killed')).toBe(true);
    });

    it('元のRunStateを変更しない（イミュータビリティ）', () => {
      const run = makeRun({
        en: { n: 'test', hp: 100, mhp: 100, atk: 5, def: 0, bone: 1 },
        hp: 50, mhp: 80, atk: 10, aM: 1, dm: 1,
      });
      const originalHp = run.hp;
      tick(run, false, () => 0.5);
      expect(run.hp).toBe(originalHp);
    });

    describe('環境ダメージによる死亡判定', () => {
      it('環境ダメージが致死量のとき、そのtickでプレイヤーが死亡し敵は撃破されない', () => {
        // Arrange: 氷河バイオーム(環境ダメージ3)、HP2で必ず致死。敵は瀕死だが攻撃前に死ぬ
        const run = makeRun({
          cBT: 'glacier',
          hp: 2, mhp: 80,
          en: { n: 'weak', hp: 1, mhp: 1, atk: 1, def: 0, bone: 5 },
          atk: 100, aM: 1, dm: 1,
        });

        // Act
        const result = tick(run, false, () => 0.5);

        // Assert: プレイヤー死亡イベントが発火し、敵撃破は発火しない
        expect(result.events.some(e => e.type === 'player_dead')).toBe(true);
        expect(result.events.some(e => e.type === 'enemy_killed')).toBe(false);
        expect(result.nextRun.hp).toBe(0);
      });

      it('環境ダメージで負HPになる状況でも事後条件例外を投げない（回帰）', () => {
        // Arrange: 環境ダメージで負HP→同tickで敵撃破できる構成（旧バグの再現条件）
        const run = makeRun({
          cBT: 'glacier',
          hp: 2, mhp: 80,
          en: { n: 'weak', hp: 1, mhp: 1, atk: 1, def: 0, bone: 5 },
          atk: 100, aM: 1, dm: 1,
        });

        // Act / Assert: dev環境(NODE_ENV=test)でも ensureTickResult が例外を投げない
        expect(() => tick(run, false, () => 0.5)).not.toThrow();
      });

      it('復活の儀を保有していれば環境フェーズでの致死後に復活し同tickで敵を撃破する', () => {
        // Arrange:
        //   - glacier(環境ダメージ3)、hp=2で環境フェーズが致死（hp: 2-3=-1）
        //   - tb.rv=1 かつ rvU=0 により復活の儀が env フェーズ直後に発動し HP=floor(80*0.3)=24 に回復
        //   - 敵を hp=1/def=0 の弱設定にし、atk=100 で復活後の攻撃で確実に撃破
        //   → env直後の tickDeathCheck が除去された旧コードでは、負HPのまま
        //     敵撃破経路に進み resolveEnemyDefeat の ensureTickResult が例外を投げる
        const run = makeRun({
          cBT: 'glacier',
          hp: 2, mhp: 80,
          tb: { ...TB_DEFAULTS, rv: 1 },
          rvU: 0,
          en: { n: 'fragile', hp: 1, mhp: 1, atk: 1, def: 0, bone: 5 },
          atk: 100, aM: 1, dm: 1,
        });

        // Act
        const result = tick(run, false, () => 0.5);

        // Assert:
        //   - player_dead イベントが発火しない（復活の儀が機能している）
        //   - enemy_killed イベントが発火する（復活後に敵を撃破できている）
        //   - nextRun.hp が正（復活後の HP が維持されている）
        //   - 例外を投げない（ensureTickResult の事後条件を満たしている）
        expect(result.events.some(e => e.type === 'player_dead')).toBe(false);
        expect(result.events.some(e => e.type === 'enemy_killed')).toBe(true);
        expect(result.nextRun.hp).toBeGreaterThan(0);
      });

      it('環境ダメージが非致死なら通常どおり戦闘が継続する', () => {
        // Arrange: 氷河(環境ダメージ3)だがHP80で生存。敵は硬く倒れない
        const run = makeRun({
          cBT: 'glacier',
          hp: 80, mhp: 80,
          en: { n: 'tough', hp: 1000, mhp: 1000, atk: 1, def: 0, bone: 1 },
          atk: 10, aM: 1, dm: 1,
        });

        // Act
        const result = tick(run, false, () => 0.5);

        // Assert: 死亡せずターンが進行し、環境ダメージ3＋敵攻撃1でHP76
        expect(result.events.some(e => e.type === 'player_dead')).toBe(false);
        expect(result.nextRun.turn).toBe(1);
        expect(result.nextRun.hp).toBe(76);
      });
    });

    describe('ボスの被ダメージ上限', () => {
      it('ボスは1ターンに最大HPの40%までしか削れず一撃で倒せない', () => {
        // Arrange: 最大HP1000のボス。プレイヤーは過剰火力だが上限で400までしか削れない
        const run = makeRun({
          en: { n: 'ボス', hp: 1000, mhp: 1000, atk: 1, def: 0, bone: 5, boss: true },
          atk: 100000, aM: 1, dm: 1,
        });

        // Act: rng=0.99 で会心を回避
        const result = tick(run, false, () => 0.99);

        // Assert: 1000 - floor(1000×0.4)=400 を下回らず、撃破されない
        expect(result.nextRun.en?.hp).toBe(600);
        expect(result.events.some(e => e.type === 'enemy_killed')).toBe(false);
      });

      it('非ボスは上限なしで一撃で倒せる', () => {
        const run = makeRun({
          en: { n: '雑魚', hp: 1000, mhp: 1000, atk: 1, def: 0, bone: 5 },
          atk: 100000, aM: 1, dm: 1,
        });
        const result = tick(run, false, () => 0.99);
        expect(result.events.some(e => e.type === 'enemy_killed')).toBe(true);
      });

      it('装甲ボスは装甲がある間は本体HPが減らず（装甲を削る）撃破できない', () => {
        // Arrange: 装甲1000のボス。過剰火力でも per-turn 上限400まで＝装甲が400吸収し本体HPは不変
        const run = makeRun({
          en: { n: '装甲ボス', hp: 1000, mhp: 1000, atk: 1, def: 0, bone: 5, boss: true, armor: 1000 },
          atk: 100000, aM: 1, dm: 1,
        });
        const result = tick(run, false, () => 0.99);
        expect(result.nextRun.en?.hp).toBe(1000);        // 本体HPは無傷
        expect(result.nextRun.en?.armor).toBe(600);      // 装甲 1000 - 上限400
        expect(result.events.some(e => e.type === 'enemy_killed')).toBe(false);
      });

      it('棘の守護の反射ダメージも装甲を経由し、装甲未ブレイク中は本体HPを削らない', () => {
        // Arrange: 装甲1000のボス。敵の攻撃でプレイヤーが被弾→反射が発生する。
        // プレイヤー火力は極小(1)なので装甲はほぼ削れず、反射が本体HPに通れば不変条件違反になる。
        const run = makeRun({
          en: { n: '装甲ボス', hp: 1000, mhp: 1000, atk: 100, def: 0, bone: 5, boss: true, armor: 1000 },
          hp: 500, mhp: 500, atk: 1, def: 0,
          keystones: ['thorn_guard'],
        });
        const result = tick(run, false, () => 0.99); // 会心・二次攻撃を回避

        // Assert: 反射は装甲に吸収され、本体HPは無傷（装甲未ブレイク中の不変条件）
        expect(result.nextRun.en?.hp).toBe(1000);
        expect(result.nextRun.en?.armor).toBeLessThan(1000);
      });

      it('ボスへの与ダメージ統計(dmgDealt)は per-turn 上限でクランプした実ダメージを計上する', () => {
        // Arrange: 装甲なし(ブレイク済み相当)のボス。過剰火力でも本体に通るのは上限400
        const run = makeRun({
          en: { n: 'ボス', hp: 1000, mhp: 1000, atk: 1, def: 0, bone: 5, boss: true },
          atk: 100000, aM: 1, dm: 1, dmgDealt: 0,
        });
        const result = tick(run, false, () => 0.99);

        // Assert: dmgDealt は生の火力(100000)でなく、上限でクランプした実ダメージ(400)
        expect(result.nextRun.dmgDealt).toBe(400);
      });

      it('装甲を削り切るとブレイクし、以降は本体HPに通る', () => {
        // Arrange: 装甲を残り300にしておく。上限400 → 装甲300吸収しブレイク、余剰100が本体へ
        const run = makeRun({
          en: { n: '装甲ボス', hp: 1000, mhp: 1000, atk: 1, def: 0, bone: 5, boss: true, armor: 300 },
          atk: 100000, aM: 1, dm: 1,
        });
        const result = tick(run, false, () => 0.99);
        expect(result.nextRun.en?.armor).toBe(0);        // 装甲ブレイク
        expect(result.nextRun.en?.hp).toBe(900);         // 本体 1000 - 余剰100
        expect(result.nextRun.log.some(l => l.x.includes('ブレイク'))).toBe(true);
        expect(result.events).toContainEqual({ type: 'armor_break' });
      });

      it('反射で装甲を割ったときも armor_break を知らせる', () => {
        const run = makeRun({
          en: { n: '装甲ボス', hp: 1000, mhp: 1000, atk: 100, def: 0, bone: 5, boss: true, armor: 10 },
          hp: 500, mhp: 500, atk: 1, def: 0, keystones: ['thorn_guard'],
        });
        const result = tick(run, false, () => 0.99);
        expect(result.nextRun.en?.armor).toBe(0);
        expect(result.events.filter(e => e.type === 'armor_break')).toHaveLength(1);
      });

      it('上限を超えたターンだけ、通った量を hit_capped で知らせ、ログにも残す', () => {
        const en = { n: 'ボス', hp: 1000, mhp: 1000, atk: 1, def: 0, bone: 5, boss: true, armor: 1000 };
        const over = tick(makeRun({ en, atk: 100000 }), false, () => 0.99);
        expect(over.events).toContainEqual({ type: 'hit_capped', v: 400 });
        expect(over.nextRun.log.some(l => l.x.includes('上限') && l.x.includes('400'))).toBe(true);

        const under = tick(makeRun({ en, atk: 50 }), false, () => 0.99);
        expect(under.events.some(e => e.type === 'hit_capped')).toBe(false);
      });
    });
  });
});

describe('tick', () => {
  it('敵にダメージを与える', () => {
    const run = makeRun({
      en: { n: 'テスト', hp: 100, mhp: 100, atk: 5, def: 0, bone: 1 },
    });
    const { nextRun } = tick(run, false, () => 0.99); // no crit
    expect(nextRun.en!.hp).toBeLessThan(100);
    expect(nextRun.dmgDealt).toBeGreaterThan(0);
  });

  it('敵を倒すとenemy_killedイベントが発生する', () => {
    const run = makeRun({
      en: { n: 'テスト', hp: 1, mhp: 100, atk: 5, def: 0, bone: 1 },
    });
    const { events } = tick(run, false, () => 0.99);
    expect(events.some(e => e.type === 'enemy_killed')).toBe(true);
  });

  it('プレイヤーが死亡するとplayer_deadイベントが発生する', () => {
    const run = makeRun({
      hp: 1, mhp: 80,
      en: { n: 'テスト', hp: 1000, mhp: 1000, atk: 100, def: 0, bone: 1 },
    });
    const { events } = tick(run, false, () => 0.99);
    expect(events.some(e => e.type === 'player_dead')).toBe(true);
  });

  it('復活の儀で復活する', () => {
    const run = makeRun({
      hp: 1, mhp: 100, tb: { ...TB_DEFAULTS, rv: 1 },
      en: { n: 'テスト', hp: 1000, mhp: 1000, atk: 200, def: 0, bone: 1 },
    });
    const { nextRun, events } = tick(run, false, () => 0.99);
    expect(nextRun.rvU).toBe(1);
    expect(nextRun.hp).toBeGreaterThan(0);
    expect(events.some(e => e.type === 'player_dead')).toBe(false);
  });
});

describe('SE イベント発火', () => {
  it('tick で敵から攻撃を受けると plDmg SE が発火する', () => {
    // Arrange: 敵が硬く倒されない状態にして敵の攻撃フェーズに到達させる
    const run = makeRun({
      hp: 80, mhp: 80, atk: 5, def: 0, cr: 0,
      en: { n: 'テスト敵', hp: 500, mhp: 500, atk: 10, def: 0, bone: 1 },
    });

    // Act
    const { events } = tick(run, false, () => 0.5);

    // Assert: plDmg SE が含まれている
    const plDmgEvents = events.filter(e => e.type === 'sfx' && e.sfx === 'plDmg');
    expect(plDmgEvents.length).toBeGreaterThanOrEqual(1);
  });

  it('環境ダメージのあるバイオームで envDmg SE が発火する', () => {
    // Arrange: 氷河バイオーム（環境ダメージあり）
    const run = makeRun({
      hp: 80, mhp: 80, atk: 100, def: 0, cr: 0,
      cBT: 'glacier',
      en: { n: 'テスト敵', hp: 200, mhp: 200, atk: 5, def: 0, bone: 1 },
    });

    // Act
    const { events } = tick(run, false, () => 0.5);

    // Assert: envDmg SE が含まれている
    const envDmgEvents = events.filter(e => e.type === 'sfx' && e.sfx === 'envDmg');
    expect(envDmgEvents.length).toBeGreaterThanOrEqual(1);
  });

  it('草原バイオームでも環境ダメージはないため envDmg SE は発火しない', () => {
    // Arrange: 草原バイオーム（環境ダメージなし）
    const run = makeRun({
      hp: 80, mhp: 80, atk: 100, def: 0, cr: 0,
      cBT: 'grassland',
      en: { n: 'テスト敵', hp: 200, mhp: 200, atk: 5, def: 0, bone: 1 },
    });

    // Act
    const { events } = tick(run, false, () => 0.5);

    // Assert: envDmg SE が含まれていない
    const envDmgEvents = events.filter(e => e.type === 'sfx' && e.sfx === 'envDmg');
    expect(envDmgEvents).toHaveLength(0);
  });
});

describe('tick() シナジー統合', () => {
  it('huntシナジーでATKボーナスが攻撃ダメージに反映される', () => {
    // Arrange: huntタグ進化2枚 → Tier1 ATK+8
    const huntEvos: Evolution[] = [mkEvo(['hunt']), mkEvo(['hunt'])];
    const enemy = { n: 'テスト', hp: 500, mhp: 500, atk: 5, def: 0, bone: 1 };
    const runWithSyn = makeRun({ evs: huntEvos, en: enemy });
    const runNoSyn = makeRun({ en: { ...enemy }, evs: [] });

    // Act
    const { nextRun: r1 } = tick(runWithSyn, false, () => 0.99);
    const { nextRun: r2 } = tick(runNoSyn, false, () => 0.99);

    // Assert: シナジーありの方がダメージが多い
    expect(r1.dmgDealt).toBeGreaterThan(r2.dmgDealt);
  });

  it('fireシナジーで火傷ダメージが増加する', () => {
    // Arrange: fireタグ進化2枚 → Tier1 burnMul=1.3
    const fireEvos: Evolution[] = [mkEvo(['fire']), mkEvo(['fire'])];
    const enemy = { n: 'テスト', hp: 500, mhp: 500, atk: 5, def: 0, bone: 1 };
    const runWithSyn = makeRun({ burn: 1, evs: fireEvos, en: enemy });
    const runNoSyn = makeRun({ burn: 1, en: { ...enemy }, evs: [] });

    // Act
    const { nextRun: r1 } = tick(runWithSyn, false, () => 0.99);
    const { nextRun: r2 } = tick(runNoSyn, false, () => 0.99);

    // Assert: シナジーありの方が総ダメージが多い（火傷ダメージ増加分）
    expect(r1.dmgDealt).toBeGreaterThan(r2.dmgDealt);
  });

  it('shieldシナジーでDEFボーナスにより被ダメが軽減される', () => {
    // Arrange: shieldタグ進化2枚 → Tier1 DEF+3
    const shieldEvos: Evolution[] = [mkEvo(['shield']), mkEvo(['shield'])];
    const enemy = { n: 'テスト', hp: 500, mhp: 500, atk: 20, def: 0, bone: 1 };
    const runWithSyn = makeRun({ evs: shieldEvos, en: enemy });
    const runNoSyn = makeRun({ en: { ...enemy }, evs: [] });

    // Act
    const { nextRun: r1 } = tick(runWithSyn, false, () => 0.99);
    const { nextRun: r2 } = tick(runNoSyn, false, () => 0.99);

    // Assert: シナジーありの方が被ダメが少ない
    expect(r1.dmgTaken).toBeLessThan(r2.dmgTaken);
  });

  it('ボスから受けた分だけを、ボス戦の被ダメージに足す', () => {
    const enemy = { n: 'テスト', hp: 500, mhp: 500, atk: 20, def: 0, bone: 1 };
    const { nextRun: normal } = tick(makeRun({ en: enemy }), false, () => 0.99);
    const { nextRun: boss } = tick(makeRun({ en: { ...enemy, boss: true } }), false, () => 0.99);
    expect(normal.dmgTaken).toBeGreaterThan(0);
    expect(normal.bossDmgTaken ?? 0).toBe(0);
    expect(boss.bossDmgTaken).toBe(boss.dmgTaken);
  });

  it('tribeシナジーで仲間の攻撃ダメージが増加する', () => {
    // Arrange: tribeタグ進化2枚 → Tier1 allyAtkBonus+5
    const tribeEvos: Evolution[] = [mkEvo(['tribe']), mkEvo(['tribe'])];
    const ally = { n: '仲間', hp: 50, mhp: 50, atk: 10, t: 'tech' as const, a: 1 };
    const enemy = { n: 'テスト', hp: 500, mhp: 500, atk: 5, def: 0, bone: 1 };
    const runWithSyn = makeRun({ al: [{ ...ally }], evs: tribeEvos, en: enemy });
    const runNoSyn = makeRun({ al: [{ ...ally }], en: { ...enemy }, evs: [] });

    // Act
    const { nextRun: r1 } = tick(runWithSyn, false, () => 0.99);
    const { nextRun: r2 } = tick(runNoSyn, false, () => 0.99);

    // Assert: シナジーありの方が合計ダメージが多い
    expect(r1.dmgDealt).toBeGreaterThan(r2.dmgDealt);
  });

  it('applyEvo で進化が evs に記録される', () => {
    const run = makeRun();
    const evo = EVOS[0];
    const { nextRun } = applyEvo(run, evo, Math.random);
    expect(nextRun.evs).toHaveLength(1);
    expect(nextRun.evs[0]).toBe(evo);
    // 元のステートは不変
    expect(run.evs).toHaveLength(0);
  });

  it('新規進化6種がEVOS内に存在しデュアルタグを持つ', () => {
    const newNames = ['霜の牙', '野火の種', '根の盾', '祖霊の祝福', '血の熱狂', '凍れる祈り'];
    for (const name of newNames) {
      const evo = EVOS.find(e => e.n === name);
      expect(evo).toBeDefined();
      expect(evo!.tags).toBeDefined();
      expect(evo!.tags!.length).toBe(2);
    }
  });

  it('regenシナジーでHP回復量が増加する', () => {
    // Arrange: regenタグ進化2枚 → Tier1 healBonusRatio=0.5
    const regenEvos: Evolution[] = [mkEvo(['regen']), mkEvo(['regen'])];
    const enemy = { n: 'テスト', hp: 500, mhp: 500, atk: 5, def: 0, bone: 1 };
    // tb.rg > 0 でリジェネ有効
    const tb = { ...TB_DEFAULTS, rg: 0.02 };
    const runWithSyn = makeRun({ hp: 50, mhp: 80, evs: regenEvos, en: enemy, tb });
    const runNoSyn = makeRun({ hp: 50, mhp: 80, en: { ...enemy }, tb: { ...tb }, evs: [] });

    // Act
    const { nextRun: r1 } = tick(runWithSyn, false, () => 0.99);
    const { nextRun: r2 } = tick(runNoSyn, false, () => 0.99);

    // Assert: シナジーありの方がHP回復が多い（被ダメ考慮後も）
    // HPの差で比較: r1.hp - r2.hp > 0 （同じ被ダメなので回復分だけ差がつく）
    const hpDiff1 = r1.hp - 50;
    const hpDiff2 = r2.hp - 50;
    expect(hpDiff1).toBeGreaterThan(hpDiff2);
  });
});

describe('tick — 棘の守護の反射キル（同tick確定）', () => {
  it('反射ダメージで敵が倒れたら、その tick 内で撃破が確定する', () => {
    // プレイヤー攻撃では敵を倒せない（敵DEF高く dm=1）が、反射で倒れる状況を作る
    //   player atk=8, en.def=1000 → 通常攻撃 dm = max(1, 8-1000)=1 → en.hp 2→1
    //   en.atk=100, player def=0 → 被ダメ 100、反射 = floor(100×0.3)=30 → en.hp 1-30=-29
    //   rng=0.99 で会心なし・追撃なし
    const r = makeRun({
      keystones: ['thorn_guard'],
      atk: 8, def: 0, hp: 1000, mhp: 1000, cr: 0, kills: 0,
      en: { n: '岩亀', hp: 2, mhp: 100, atk: 100, def: 1000, bone: 3 },
    });
    const res = tick(r, false, () => 0.99);
    expect(res.nextRun.kills).toBe(1);
    expect(res.events.some(ev => ev.type === 'enemy_killed')).toBe(true);
    expect(res.nextRun.en!.hp).toBe(0);
  });
});
