/**
 * 灰燼の城壁 - 反実仮想の交絡検査（台本を「新敵の入らない版」に固定・修正ラウンド1）
 *
 * `counterfactual.test.ts` の「再生で提示が増える組は交絡として除外される（isClean=false）」は
 * `isClean` の `noExtraOffers` 節を守る唯一のテストで、heavy プリセットがステージ2 で敗北する
 * シード `[20, 21, 34, 39, 54]` に「最後の獲得を抜いた再生がステージ2 に勝ち、実ランに無かった
 * 2回目の提示が現れる」ことを前提にしていた。
 *
 * Task 8（`76259c29`）で暫定ステージの層2 に盾衛（`warden`）・癒し手（`mender`）が出るようになった
 * 結果、抜いた再生がステージ2 に勝てなくなり、上記5シードのうち4シード（20・21・39・54）で
 * 前提の場面そのものが消えた（コントローラの実測・2026-09-25。34 だけは元から前提のとおり）。
 * `runCounterfactual` という測定道具は壊れていない——台本の難度が変わって、道具が検査する
 * 場面が偶然に減っただけである。
 *
 * **このテストが守るのは測定道具（`isClean` の `noExtraOffers` 節）の規則であって、
 * 台本の難しさではない。** そのため、このファイルに限り `stage-pool` を
 * 「現行の暫定ステージから、反復7 段階2 で足した新敵（`warden` / `mender`）の出現だけを
 * 取り除いた台本」に差し替え、前提の場面を再現する。**台本を差し替えたのはこのファイルだけ**で、
 * `stage-pool.ts` 本体（他のテスト・アプリ本体が使う台本）は変えていない。
 *
 * **反復7 で獲得を強化（札の置き換え）に作り直した（2026-12-05）。** 前提の場面は
 * 「札を足すとデッキが薄まり、獲得を抜いた再生が勝つ」ことに依存していたので消えた
 * （強化で弱くなる札は無い）。そこで、このファイルに限り `card-upgrade` の `upgradeCard` を
 * 「強化すると働かなくなる」版（攻撃 0・HP 1・罠の回数 0・魔力炉はマナを生まない）に
 * 差し替え、「強化を抜くと勝つ」場面を作る。シードは差し替え後の実測で選び直した
 * （heavy・シード 1〜120 で前提を満たしたのは 27 シード。元の5シードのうち 34・39 は含まれる）。
 * 守るものは同じく測定道具の規則（`noExtraOffers` 節）であり、強化の数値ではない。
 *
 * **反復7 段階3 で暫定ステージを製品から消した（2026-12-06）。** 前提の場面は暫定ステージ
 * （すべて `PLAINS_MAP`）の台本に依存するので、`stage-pool` をテスト用の固定データ
 * `fixtures/provisional-stages.ts`（段階3 直前の暫定ステージの写し）から作る版に差し替える。
 * 獲得戦略は `demandAwareAcquire`（段階3 で消した）から、シード固定の無作為の獲得に替えた。
 * 獲得戦略を替えると強化する札が変わるので、シードは替えた後の実測で選び直した
 * （heavy・シード 1〜120 で前提を満たしたのは 27 シード。元の5シードのうち 5・7・39 は含まれ、
 * 6・34 は外れた。2026-12-06）。
 */
import { PRESET_DECKS } from '../../domain/cards/card-pool';
import { greedyStrategy } from '../../domain/combat/run-simulation';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import { randomAcquireOf, type AcquireStrategy } from './expedition-simulation';
import { runCounterfactual } from './counterfactual';
import type { StageDefinition, StageTier } from '../../domain/expedition/stage-definition';
import type { WaveDefinition } from '../../domain/combat/waves';

/**
 * 差し替え対象の新敵ID（反復7 段階2 で足した2種）
 *
 * `jest.mock` はファイル先頭へホイストされ、この定数より先に（他 import の解決を通じて）
 * 走ってしまうため、factory の中では同じ値を持つ別のローカル定数を持つ（下記）。
 * ここは describe 側の検査でだけ使う。
 */
const NEW_ENEMY_IDS = ['warden', 'mender'] as const;

jest.mock('../../domain/expedition/stage-pool', () => {
  // jest.mock はファイル先頭へホイストされるため、外側の import・定数を直接参照できない
  // （ホイスト制約。上の NEW_ENEMY_IDS が初期化される前にこの factory が走る）。
  // 実物は requireActual で読み、新敵の出現だけを取り除いた台本を作って差し替える。
  const actual = jest.requireActual(
    '../../domain/expedition/stage-pool'
  ) as typeof import('../../domain/expedition/stage-pool');
  // 段階3 で製品から消した暫定ステージ（テスト用の固定データ）
  const provisional = jest.requireActual(
    './fixtures/provisional-stages'
  ) as typeof import('./fixtures/provisional-stages');

  const newEnemyIdsInFactory: readonly string[] = ['warden', 'mender'];
  const stripNewEnemies = (waves: readonly WaveDefinition[]): WaveDefinition[] =>
    waves.map((wave) => ({
      ...wave,
      entries: wave.entries.filter((entry) => !newEnemyIdsInFactory.includes(entry.enemyId)),
    }));

  // ID・層・地図・他の出現は一切変えない。波の中身（新敵の出現）だけを取り除く
  const strippedStages: StageDefinition[] = provisional.PROVISIONAL_STAGES.map((stage) => ({
    ...stage,
    waves: stripNewEnemies(stage.waves),
  }));

  return {
    ...actual,
    STAGES: strippedStages,
    // 実物の stagesOfTier は実物の STAGES を参照するため、
    // 差し替えた配列を見る版に上書きしないと差し替えが効かない（drawStages はこちらを import する）
    stagesOfTier: (tier: StageTier): readonly StageDefinition[] =>
      strippedStages.filter((s) => s.tier === tier),
  };
});

/**
 * 強化を「働かなくなる」版に差し替える（このファイル限定・反復7）
 *
 * `card-pool` はトップレベルで `upgradeCard` を呼んで強化した札を組むので、
 * モジュールごと差し替えれば `getCardDefinition('<id>+')` がこの版を返す。
 */
jest.mock('../../domain/cards/card-upgrade', () => {
  const actual = jest.requireActual(
    '../../domain/cards/card-upgrade'
  ) as typeof import('../../domain/cards/card-upgrade');
  // マナを実質生まない間隔（暫定ステージの長さより十分長い）
  const reactorIntervalNeverInFactory = 100000;
  const crippled = (
    card: import('../../domain/cards/card-definition').CardDefinition
  ): import('../../domain/cards/card-definition').CardDefinition => {
    const upgraded = actual.upgradeCard(card);
    return {
      ...upgraded,
      ...(upgraded.tower && { tower: { ...upgraded.tower, damage: 0, hp: 1 } }),
      ...(upgraded.trap && { trap: { ...upgraded.trap, damage: 0, uses: 0 } }),
      ...(upgraded.reactor && {
        reactor: { ...upgraded.reactor, intervalTicks: reactorIntervalNeverInFactory },
      }),
      ...(upgraded.ember && { ember: { ...upgraded.ember, damage: 0 } }),
    };
  };
  return { ...actual, upgradeCard: crippled };
});

// jest.mock の後に import しないと差し替えが効かない
import { stagesOfTier } from '../../domain/expedition/stage-pool';
import { getCardDefinition } from '../../domain/cards/card-pool';

/** シード固定の無作為の獲得。乱数の状態を共有しないよう、実行のたびに新しく作る */
const seededRandomAcquire = (seed: number): AcquireStrategy => {
  const rng = createSeededRandom(seed);
  return randomAcquireOf(() => rng.random());
};

const swift = PRESET_DECKS.swift?.cards ?? [];
const base = {
  initialDeck: swift,
  strategy: greedyStrategy,
  randomFactory: createSeededRandom,
};

describe('runCounterfactual（台本を新敵の入らない版に固定した交絡検査・修正ラウンド1）', () => {
  it('再生で提示が増える組は交絡として除外される（isClean=false）', () => {
    // **このテストは `isClean` の `noExtraOffers` 節を守る唯一のテストである。**
    // heavy プリセットはステージ2 で敗北することがあり、
    // そのとき最後の獲得はステージ1 後の提示になる。獲得を抜いた再生で
    // ステージ2 に勝ってしまうと、**実ランには存在しなかった2回目の提示**が
    // 現れる。この組を測定に使うと、比較していない選択の差が結果に混ざる。
    //
    // swift プリセットでは 40/40 でステージ1・2 を必勝するため、この経路は
    // 一度も通らない。**プリセットを変えるとこのテストは何も検査しなくなる。**
    // 段階4（2026-12-06）で製品の重厚型の落網1枚を火砲台に替えた。この場面は替える前の
    // 重厚型（落網2枚）で選んだシードに依存するので、替える前のデッキをここに固定する
    // （このテストが守るのは道具の noExtraOffers 節で、製品のプリセットではない）
    // 反復8 でデッキが20枚に戻ったため、同じ性格（落網2枚以上・弱い）の20枚に組み直し、
    // 下の条件（実ランがステージ2 までに敗北し、提示が1回で、再生で提示が増える）を
    // 満たすシードを 1〜40 から探し直した（B 案: 魔力炉5・石壁2・徹甲弩3・落網3・投石機2・弩砲2・篝火3）
    const heavy = [
      ...Array<string>(5).fill('reactor'),
      ...Array<string>(2).fill('stone-wall'),
      ...Array<string>(3).fill('piercer'),
      ...Array<string>(3).fill('snare-net'),
      ...Array<string>(2).fill('catapult'),
      ...Array<string>(2).fill('ballista'),
      ...Array<string>(3).fill('beacon'),
    ];
    // 強化を「働かなくなる」版に差し替えた上で、実測で要因が `!noExtraOffers` だと
    // 確認したシード（2026-12-05 に [5, 6, 7, 34, 39] を選び、段階3 で獲得戦略を無作為に
    // 替えたので 2026-12-06 に選び直した。6・34 は前提を外れたので 2・4 に替えた）
    // 反復8（2026-12-17）: 城の基本収入（BASE_MANA_INTERVAL_TICKS）で経済が変わり前提が崩れたため、
    // デッキは同じまま、同じ条件（実ランがステージ2 までに敗北・提示が1回・再生で提示が増える）を
    // 満たすシードを 1〜60 から探し直した（該当: 12, 20, 28, 35, 38, 41, 44, 50, 60）
    const confoundedSeeds = [12, 20, 28, 35, 38];
    confoundedSeeds.forEach((seed) => {
      const pair = runCounterfactual({
        ...base, initialDeck: heavy, seed, acquire: seededRandomAcquire(seed),
      });
      expect(pair.lastTaken).toBeDefined();
      // **発火要因を要因B（!noExtraOffers）に固定する。**
      // stagesCleared < 2 は「実ランがステージ2 までに敗北した」ことを意味し、
      // そのとき提示は1回しか起きていないので lastOfferIndex 0 は最後の提示であり、
      // `isLastOffer` は必ず true。したがって isClean=false の原因は
      // `noExtraOffers` 以外にありえない。
      //
      // **この2行が無いと、将来この組の発火要因が要因A（!isLastOffer）へ移ったとき、**
      // **テストは緑のまま `noExtraOffers` 節が無防備に戻る**（レビュー指摘 R1）。
      expect(pair.lastOfferIndex).toBe(0);
      expect(pair.actual.stagesCleared).toBeLessThan(2);
      expect(pair.isClean).toBe(false);
    });
  });
});

describe('強化の差し替えが効いていることの検査（このファイル限定・反復7）', () => {
  it('mock 越しの強化した札は働かず、差し替え前（requireActual）の強化した札は働く', () => {
    // これが無いと、将来 mock が効かなくなっても別の理由で緑のまま残りうる
    expect(getCardDefinition('ballista+').tower?.damage).toBe(0);
    expect(getCardDefinition('reactor+').reactor?.intervalTicks).toBeGreaterThan(
      getCardDefinition('reactor').reactor?.intervalTicks ?? Infinity
    );
    const actualUpgrade = jest.requireActual(
      '../../domain/cards/card-upgrade'
    ) as typeof import('../../domain/cards/card-upgrade');
    expect(actualUpgrade.upgradeCard(getCardDefinition('ballista')).tower?.damage).toBeGreaterThan(
      getCardDefinition('ballista').tower?.damage ?? Infinity
    );
  });
});

describe('台本の差し替えが効いていることの検査（このファイル限定・修正ラウンド1）', () => {
  const enemiesOf = (stage: StageDefinition): Set<string> =>
    new Set(stage.waves.flatMap((wave) => wave.entries.map((entry) => entry.enemyId)));

  it('mock 越しの stagesOfTier は暫定ステージ（テスト用の固定データ）を返す（段階3）', () => {
    // 本番の STAGES（隘路など）に戻ると、前提の場面（PLAINS_MAP の台本）が消える
    expect(([1, 2, 3] as const).flatMap((tier) => stagesOfTier(tier).map((s) => s.id))).toEqual([
      'prov-t1-a', 'prov-t1-b', 'prov-t2-a', 'prov-t2-b', 'prov-t3-a', 'prov-t3-b',
    ]);
  });

  it('mock 越しの stagesOfTier には新敵が1つも無く、差し替え前（requireActual）の層2 には少なくとも1つある', () => {
    // これが無いと、将来 mock が効かなくなっても（例: import のパスが変わる）
    // テストが別の理由で緑のまま残りうる
    ([1, 2, 3] as const).forEach((tier) => {
      stagesOfTier(tier).forEach((stage) => {
        NEW_ENEMY_IDS.forEach((id) => expect(enemiesOf(stage).has(id)).toBe(false));
      });
    });

    // 差し替えの元（テスト用の固定データの暫定ステージ）の層2 には新敵がいる
    const provisional = jest.requireActual(
      './fixtures/provisional-stages'
    ) as typeof import('./fixtures/provisional-stages');
    const actualTier2HasNewEnemy = provisional
      .provisionalStagesOfTier(2)
      .some((stage) => NEW_ENEMY_IDS.some((id) => enemiesOf(stage).has(id)));
    expect(actualTier2HasNewEnemy).toBe(true);
  });
});
