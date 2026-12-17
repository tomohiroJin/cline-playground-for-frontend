/**
 * 段階4 の較正の道具（設計書 2026-12-06 §5.1）のテスト
 *
 * **ここではゲートの測定をしない。** シードは 1〜50 の範囲だけを使い、
 * 勝率などの集計値を出力・表明しない（道具が正しく動くことだけを確かめる）。
 * 調整帯 1451〜1650・確認帯 1651〜1750・やり直し 1751〜1850 には触れない（§2）。
 */
import { PRESET_DECKS } from '../../domain/cards/card-pool';
import { createDeck } from '../../domain/cards/deck';
import { createCombatState, LIFE_INITIAL, MANA_INITIAL, type CombatState, type TickEvent } from '../../domain/combat/combat-state';
import { getEnemySpec, ENEMY_IDS, type EnemyAbilityOverrides } from '../../domain/combat/enemies';
import { greedyStrategy, simulateRunCollecting, type Strategy } from '../../domain/combat/run-simulation';
import { STAGES } from '../../domain/expedition/stage-pool';
import type { StageDefinition } from '../../domain/expedition/stage-definition';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import {
  emptyCalibrationTally,
  runStageForCalibration,
  tallyCalibrationTick,
  WITHOUT_ARMOR_AND_HEAL,
  type StageCalibrationInput,
} from './stage-calibration';

const swift = PRESET_DECKS.swift?.cards ?? [];
const heavy = PRESET_DECKS.heavy?.cards ?? [];
const DECKS: ReadonlyArray<readonly [string, readonly string[]]> = [['swift', swift], ['heavy', heavy]];
const SEEDS = [1, 2, 3, 4, 5];

const stageOf = (id: string): StageDefinition => {
  const stage = STAGES.find((s) => s.id === id);
  if (!stage) throw new Error(`ステージが無い: ${id}`);
  return stage;
};

const inputOf = (
  stage: StageDefinition,
  cards: readonly string[],
  seed: number,
  enemyOverrides?: EnemyAbilityOverrides
): StageCalibrationInput => ({
  stage, cards, seed, strategy: greedyStrategy, randomFactory: createSeededRandom, enemyOverrides,
});

/** 盾衛・癒し手が出るステージ（設計書 §3 `C3` の4本） */
const usesWardenOrMender = (stage: StageDefinition): boolean =>
  stage.waves.some((w) => w.entries.some((e) => e.enemyId === 'warden' || e.enemyId === 'mender'));

/**
 * 「元の敵と同じ数値」の差し替え（陰性対照）
 *
 * 製品の表への参照を渡すと、差し替えの経路が実は製品の表を読んでいるだけでも一致してしまう。
 * **数値を書き写した新しいオブジェクト**を渡す（書き写しのずれは下のテストで製品と照合する）。
 */
const SAME_AS_PRODUCT: EnemyAbilityOverrides = new Map([
  ['warden', { armor: 4 }],
  ['mender', { heal: { amount: 3, intervalTicks: 40, radius: 1.5 } }],
]);

/** 全7種の能力を製品から複製した差し替え（載っていない敵の扱いに依存しない版） */
const ALL_COPIED: EnemyAbilityOverrides = new Map(
  ENEMY_IDS.map((id) => {
    const spec = getEnemySpec(id);
    return [id, { armor: spec.armor, heal: spec.heal ? { ...spec.heal } : undefined }] as const;
  })
);

/** 手作りの状態（tallyCalibrationTick の境界の検査用） */
const stateAt = (tick: number, drawPile: string[], events: TickEvent[], mana = 0): CombatState => ({
  ...createCombatState({ drawPile, hand: [], graveyard: [] }, []),
  tick,
  events,
  mana,
});

describe('tallyCalibrationTick（1 tick ぶんの集計）', () => {
  it('山札が初めて空になった tick を尽きた tick として覚え、後の tick で上書きしない', () => {
    let tally = emptyCalibrationTally();
    tally = tallyCalibrationTick(tally, stateAt(359, ['reactor'], []));
    tally = tallyCalibrationTick(tally, stateAt(360, [], []));
    tally = tallyCalibrationTick(tally, stateAt(361, [], []));

    expect(tally.exhaustedTick).toBe(360);
  });

  it('尽きた tick ちょうどの漏れは「尽きた後」に数えない（`>` で数える）', () => {
    let tally = emptyCalibrationTally();
    tally = tallyCalibrationTick(tally, stateAt(360, [], [{ kind: 'leak', enemyId: 1 }]));

    expect(tally.leaksTotal).toBe(1);
    expect(tally.leaksAfterExhausted).toBe(0);
  });

  it('尽きた tick より後の漏れを1件ずつ数える（同じ tick の2件は2）', () => {
    let tally = emptyCalibrationTally();
    tally = tallyCalibrationTick(tally, stateAt(360, [], []));
    tally = tallyCalibrationTick(tally, stateAt(361, [], [{ kind: 'leak', enemyId: 1 }, { kind: 'leak', enemyId: 2 }]));

    expect(tally.leaksAfterExhausted).toBe(2);
    expect(tally.leakTicks).toEqual([361, 361]);
  });

  it('山札が残っている間の漏れは全体にだけ数える', () => {
    const tally = tallyCalibrationTick(emptyCalibrationTally(), stateAt(100, ['reactor'], [{ kind: 'leak', enemyId: 1 }]));

    expect(tally.exhaustedTick).toBeUndefined();
    expect(tally.leaksTotal).toBe(1);
    expect(tally.leaksAfterExhausted).toBe(0);
  });

  it('最後に出した tick とその tick の終わりのマナ・マナ収入を run-summary と同じ定義で数える', () => {
    let tally = emptyCalibrationTally();
    tally = tallyCalibrationTick(tally, stateAt(10, ['reactor'], [{ kind: 'played', cardId: 'reactor' }, { kind: 'mana', amount: 1 }], 3));
    tally = tallyCalibrationTick(tally, stateAt(11, ['reactor'], [{ kind: 'mana', amount: 1 }], 4));

    expect(tally.lastPlayTick).toBe(10);
    expect(tally.lastPlayMana).toBe(3);
    expect(tally.manaIncomeTotal).toBe(MANA_INITIAL + 2);
  });
});

describe('runStageForCalibration（ステージ単位の実行）', () => {
  it('差し替えなしでは、同じ初期状態の simulateRunCollecting と結果・イベント列が一致する', () => {
    const stage = stageOf('castle-town');
    const seed = 3;
    const random = createSeededRandom(seed);
    const initial = createCombatState(createDeck(swift, () => random.random()), stage.waves, LIFE_INITIAL);
    const reference = simulateRunCollecting(initial, greedyStrategy, stage.map);

    const result = runStageForCalibration(inputOf(stage, swift, seed));

    expect(result.outcome).toBe(reference.outcome);
    expect(result.ticks).toBe(reference.ticks);
    expect(result.lifeLeft).toBe(reference.lifeLeft);
    expect(result.eventLog).toEqual(reference.eventLog);
    expect(result.leaksTotal).toBe(reference.eventLog.filter((e) => e.kind === 'leak').length);
  });

  it('今のデッキ（速攻型・重厚型）では、680 tick まで続いたランの山札は 680 で尽きる', () => {
    const results = DECKS.flatMap(([, cards]) =>
      SEEDS.map((seed) => runStageForCalibration(inputOf(stageOf('narrows'), cards, seed)))
    );
    const lasted = results.filter((r) => r.ticks >= 680);

    expect(lasted.length).toBeGreaterThan(0);
    lasted.forEach((r) => expect(r.exhaustedTick).toBe(680));
    results.filter((r) => r.ticks < 680).forEach((r) => expect(r.exhaustedTick).toBeUndefined());
  });

  it('尽きた後の漏れは、漏れの tick のうち尽きた tick より後（`>`）のものの件数に一致する', () => {
    // 何もしない打ち手なら漏れが必ず出る（尽きる前後の両方に漏れのあるランを作る）
    const idle: Strategy = () => [];
    const result = runStageForCalibration({ ...inputOf(stageOf('castle-town'), swift, 1), strategy: idle });
    const exhausted = result.exhaustedTick ?? Number.POSITIVE_INFINITY;

    expect(result.leakTicks.length).toBe(result.leaksTotal);
    expect(result.leakTicks.some((t) => t <= exhausted)).toBe(true);
    expect(result.leaksAfterExhausted).toBe(result.leakTicks.filter((t) => t > exhausted).length);
  });

  it('決定的である（同じ入力で2回回すと完全に一致する）', () => {
    const a = runStageForCalibration(inputOf(stageOf('quarry'), heavy, 7));
    const b = runStageForCalibration(inputOf(stageOf('quarry'), heavy, 7));

    expect(b).toEqual(a);
  });

  it('presentation に依存しない（結果の型が判定項目5・6 の材料を持つ）', () => {
    const result = runStageForCalibration(inputOf(stageOf('narrows'), swift, 2));

    expect(['won', 'lost', 'playing']).toContain(result.outcome);
    expect(result.manaIncomeTotal).toBeGreaterThanOrEqual(MANA_INITIAL);
    expect(result.lastPlayTick).toBeLessThanOrEqual(result.ticks);
  });
});

describe('陰性対照: 差し替え口に元の敵と同じ数値を渡す（設計書 §5.1 の3）', () => {
  it('書き写した数値が製品の定義と一致している（陰性対照の前提）', () => {
    expect(SAME_AS_PRODUCT.get('warden')?.armor).toBe(getEnemySpec('warden').armor);
    expect(SAME_AS_PRODUCT.get('mender')?.heal).toEqual(getEnemySpec('mender').heal);
    // 書き写しが製品の表への参照ではないこと
    expect(SAME_AS_PRODUCT.get('mender')?.heal).not.toBe(getEnemySpec('mender').heal);
  });

  it.each(STAGES.map((s) => [s.id] as const))(
    '%s: 結果とイベント列が差し替えなしと完全に一致する（両デッキ・シード1〜5・2種の書き写し）',
    (stageId) => {
      const stage = stageOf(stageId);
      DECKS.forEach(([, cards]) => {
        SEEDS.forEach((seed) => {
          const base = runStageForCalibration(inputOf(stage, cards, seed));
          const same = runStageForCalibration(inputOf(stage, cards, seed, SAME_AS_PRODUCT));
          const copied = runStageForCalibration(inputOf(stage, cards, seed, ALL_COPIED));

          // 結果の全フィールド（eventLog を含む）を比べる。
          // 予期した副作用: 敵の id は変えない方式なので、名前・見た目・armor-hit の armor の値
          // （イベント列に載る）も一致するはず。id を読む箇所はイベント列の enemyId で検査される
          expect(same).toEqual(base);
          expect(copied).toEqual(base);
        });
      });
    }
  );

  it('差し替えても敵の名前・id の一覧（UI が読むもの）は変わらない', () => {
    runStageForCalibration(inputOf(stageOf('castle-town'), swift, 1, WITHOUT_ARMOR_AND_HEAL));

    expect(ENEMY_IDS).toEqual(['grunt', 'runner', 'swarm', 'brute', 'raven', 'warden', 'mender']);
    expect(getEnemySpec('warden')).toMatchObject({ name: '盾衛', armor: 4 });
    expect(getEnemySpec('mender')).toMatchObject({ name: '癒し手', heal: { amount: 3, intervalTicks: 40, radius: 1.5 } });
  });
});

describe('装甲・回復を外した反実仮想（`C3` の比べる相手）が空虚でない', () => {
  it('外す対象は盾衛と癒し手だけで、HP・速さ・攻撃・射程・飛行は差し替えの型に無い', () => {
    expect([...WITHOUT_ARMOR_AND_HEAL.keys()].sort()).toEqual(['mender', 'warden']);
    expect(WITHOUT_ARMOR_AND_HEAL.get('warden')).toEqual({});
    expect(WITHOUT_ARMOR_AND_HEAL.get('mender')).toEqual({});
  });

  it('盾衛・癒し手が出るのは石切場・鴉の谷・城下・灰の丘の4本（設計書 §3 `C3`）', () => {
    expect(STAGES.filter(usesWardenOrMender).map((s) => s.id)).toEqual(
      ['quarry', 'raven-valley', 'castle-town', 'ash-hill']
    );
  });

  it.each(STAGES.filter(usesWardenOrMender).map((s) => [s.id] as const))(
    '%s: シード1〜5 のどれかで結果かイベント列が変わり、外した版には armor-hit・enemy-healed が無い',
    (stageId) => {
      const stage = stageOf(stageId);
      const pairs = DECKS.flatMap(([, cards]) =>
        SEEDS.map((seed) => ({
          base: runStageForCalibration(inputOf(stage, cards, seed)),
          removed: runStageForCalibration(inputOf(stage, cards, seed, WITHOUT_ARMOR_AND_HEAL)),
        }))
      );

      expect(pairs.some(({ base, removed }) => JSON.stringify(base) !== JSON.stringify(removed))).toBe(true);
      pairs.forEach(({ removed }) => {
        expect(removed.eventLog.some((e) => e.kind === 'armor-hit' || e.kind === 'enemy-healed')).toBe(false);
      });
    }
  );

  it.each(STAGES.filter((s) => !usesWardenOrMender(s)).map((s) => [s.id] as const))(
    '%s（盾衛・癒し手が出ない）: 外しても結果とイベント列は変わらない',
    (stageId) => {
      const stage = stageOf(stageId);
      DECKS.forEach(([, cards]) => {
        SEEDS.forEach((seed) => {
          expect(runStageForCalibration(inputOf(stage, cards, seed, WITHOUT_ARMOR_AND_HEAL)))
            .toEqual(runStageForCalibration(inputOf(stage, cards, seed)));
        });
      });
    }
  );
});

describe('前提', () => {
  it('プリセット2種はどちらも20枚（初期手札3枚・17回のドローが 40 tick ごとなので 680 に尽きる）', () => {
    DECKS.forEach(([, cards]) => expect(cards).toHaveLength(20));
  });
});
