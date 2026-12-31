import { routeKeyOf } from '../../domain/expedition/route-record';
import { startExpedition, startStage } from './start-expedition';
import { advanceStage } from './advance-stage';
import { PRESET_DECKS, DECK_SIZE } from '../../domain/cards/card-pool';
import { shuffle, INITIAL_HAND_SIZE } from '../../domain/cards/deck';
import { COUNTDOWN_TICKS, LIFE_INITIAL } from '../../domain/combat/combat-state';
import {
  currentStage, completeStage, declineOffer, chooseAcquisition, presentOffer,
} from '../../domain/expedition/expedition-state';
import { derivedSeed } from '../../domain/shared/derived-seed';
import { upgradeBaseIdOf } from '../../domain/cards/card-upgrade';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import type { SeededRandomFactory } from '../ports/random-port';

const preset = PRESET_DECKS.swift.cards;
// テストは application 層ではないので infrastructure を直接使ってよい。
// 本番の呼び出し元（将来の presentation 側の結線）と同じ factory 実装。
const randomFactory: SeededRandomFactory = createSeededRandom;

describe('startExpedition', () => {
  it('3ステージが層1→2→3 の順に決まる', () => {
    const exp = startExpedition(preset, 42, randomFactory);
    expect(exp.stages.map((s) => s.tier)).toEqual([1, 2, 3]);
  });

  it('同じシードからは同じ遠征（決定的）', () => {
    const a = startExpedition(preset, 42, randomFactory);
    const b = startExpedition(preset, 42, randomFactory);
    expect(a.stages.map((s) => s.id)).toEqual(b.stages.map((s) => s.id));
  });

  it('シードが違えば少なくとも一部のシードで別の並びになる', () => {
    const combos = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      combos.add(startExpedition(preset, seed, randomFactory).stages.map((s) => s.id).join('|'));
    }
    expect(combos.size).toBeGreaterThan(1);
  });

  it('並びのシードを別に渡すと、ステージの並びだけがそれに従い、札の順は遠征のシードに従う（再戦。Issue #460）', () => {
    const before = startExpedition(preset, 42, randomFactory);
    // 並びの違う遠征を選び、「たまたま同じ並び」で通らないようにする
    const otherSeed = Array.from({ length: 50 }, (_, i) => i + 1).find(
      (seed) => routeKeyOf(startExpedition(preset, seed, randomFactory).stages) !== routeKeyOf(before.stages)
    )!;
    const other = startExpedition(preset, otherSeed, randomFactory);
    const rematch = startExpedition(preset, otherSeed, randomFactory, 42);

    expect(routeKeyOf(rematch.stages)).toBe(routeKeyOf(before.stages));
    expect(startStage(rematch, randomFactory).deck).toEqual(startStage(other, randomFactory).deck);
    expect(startStage(rematch, randomFactory).deck).not.toEqual(startStage(before, randomFactory).deck);
  });

  it('構築規則を満たさないデッキは契約違反', () => {
    expect(() => startExpedition(['reactor'], 1, randomFactory)).toThrow(
      'デッキが構築規則を満たしていません'
    );
  });
});

describe('startStage', () => {
  it('現在のステージの台本で戦闘状態を作る', () => {
    const exp = startExpedition(preset, 42, randomFactory);
    const combat = startStage(exp, randomFactory);
    // 長さだけの比較だと「常に stages[0].waves を渡す」変異が生き残るため、
    // 内容そのものを比較する（レビュー指摘 M4）。
    // `createCombatState` が startTick を COUNTDOWN_TICKS ぶんずらすのは
    // 意図した変換（開始カウントダウンの間は敵を出現させないため）なので、
    // 期待値側にも同じ変換をかけたうえで比較する。
    const expectedWaves = currentStage(exp)!.waves.map((w) => ({
      ...w,
      startTick: w.startTick + COUNTDOWN_TICKS,
    }));
    expect(combat.waves).toEqual(expectedWaves);
  });

  it('遠征のライフで始まる（持ち越し）', () => {
    let exp = startExpedition(preset, 42, randomFactory);
    exp = completeStage(exp, { won: true, lifeLeft: 5 });
    // `completeStage` の直後は 'offer' フェーズ（獲得未解決）で、
    // startStage は 'stage' フェーズしか受け付けない（反復6 最終レビュー指摘 I8）。
    // 獲得を断って 'stage' へ進めてから呼ぶ。
    exp = declineOffer(exp);
    expect(startStage(exp, randomFactory).life).toBe(exp.life);
    expect(exp.life).toBeLessThan(LIFE_INITIAL);
  });

  it('山札は デッキ枚数 − 初期手札 で始まる', () => {
    const combat = startStage(startExpedition(preset, 42, randomFactory), randomFactory);
    expect(combat.deck.drawPile).toHaveLength(DECK_SIZE - INITIAL_HAND_SIZE);
  });

  it('同じ遠征・同じステージなら毎回同じシャッフル（決定的）', () => {
    const exp = startExpedition(preset, 42, randomFactory);
    expect(startStage(exp, randomFactory).deck.drawPile).toEqual(startStage(exp, randomFactory).deck.drawPile);
  });

  /** 1ステージ目を勝ち、3択に ballista を載せて強化した遠征（実経路の chooseAcquisition を通す） */
  const upgradedBallista = (seed: number) => {
    const base = declineOffer(
      completeStage(startExpedition(preset, seed, randomFactory), { won: true, lifeLeft: 9 })
    );
    const offered = completeStage(startExpedition(preset, seed, randomFactory), { won: true, lifeLeft: 9 });
    const upgraded = chooseAcquisition(presentOffer(offered, ['ballista']), 'ballista');
    return { base, upgraded };
  };
  const sorted = (cards: readonly string[]): string[] => [...cards].sort();

  it('強化した遠征の次のステージで、手札＋山札は exp.deckCards と多重集合で一致し20枚', () => {
    const { upgraded } = upgradedBallista(42);
    const { hand, drawPile } = startStage(upgraded, randomFactory).deck;
    const all = [...hand, ...drawPile];
    expect(all).toHaveLength(DECK_SIZE);
    expect(sorted(all)).toEqual(sorted(upgraded.deckCards));
    expect(all).not.toContain('ballista');
    expect(all.filter((id) => id === 'ballista+')).toHaveLength(
      preset.filter((id) => id === 'ballista').length
    );
  });

  it('同じシードで強化しない遠征と比べ、札の並びは「+ を外せば同じ」', () => {
    const { base, upgraded } = upgradedBallista(42);
    const a = startStage(upgraded, randomFactory).deck;
    const b = startStage(base, randomFactory).deck;
    expect(a.hand.map(upgradeBaseIdOf)).toEqual(b.hand);
    expect(a.drawPile.map(upgradeBaseIdOf)).toEqual(b.drawPile);
    // 前提: 強化が実際に写っている（写っていなければ上の比較は自明に通る）
    expect([...a.hand, ...a.drawPile]).toContain('ballista+');
  });

  it('ステージが違えばシャッフルも違う', () => {
    const exp = startExpedition(preset, 42, randomFactory);
    const first = startStage(exp, randomFactory).deck.drawPile;
    // completeStage 直後は 'offer' フェーズ。startStage は 'stage' しか
    // 受け付けないため、断って進めてから呼ぶ（反復6 最終レビュー指摘 I8）。
    const advanced = declineOffer(completeStage(exp, { won: true, lifeLeft: 9 }));
    const second = startStage(advanced, randomFactory).deck.drawPile;
    expect(second).not.toEqual(first);
  });

  it('終了した遠征では契約違反', () => {
    const ended = completeStage(startExpedition(preset, 42, randomFactory), { won: false, lifeLeft: 0 });
    expect(() => startStage(ended, randomFactory)).toThrow('挑むステージがありません');
  });

  // 設計書 §8.2.6(g) の P1: 「両腕の基底20枚のシャッフルが全ステージで同一」。
  // 検査方法として ground truth（shuffle(initialDeckCards, derivedSeed(...)) を
  // 独立に計算して照合すること）が指定されている。上のテスト群はどれも
  // 「結果が一致する」という間接証拠しか出しておらず、この方法を
  // 実行していない。ここで直接検査する。
  describe('P1（ground truth 照合）: 基底シャッフルは獲得内容に依存しない', () => {
    it('ground truth と一致する（獲得なしのステージ1・手札と山札の両方）', () => {
      const seed = 42;
      const exp = startExpedition(preset, seed, randomFactory);
      const combat = startStage(exp, randomFactory);

      // shuffle・derivedSeed・createSeededRandom を実装から独立に組み立て、
      // startStage の結果と照合する（実装内部の呼び出しを覗くのではなく、
      // 同じ入力から同じ計算を再現して比較する）。
      const groundTruthRandom = createSeededRandom(derivedSeed(seed, 'shuffle', exp.stageIndex));
      const groundTruthShuffled = shuffle(preset, () => groundTruthRandom.random());

      expect(combat.deck.hand).toEqual(groundTruthShuffled.slice(0, INITIAL_HAND_SIZE));
      // ステージ1（stageIndex 0）は獲得がまだ無いため、山札も
      // 残り17枚（20 − INITIAL_HAND_SIZE）と完全一致するはずである。
      expect(combat.deck.drawPile).toEqual(groundTruthShuffled.slice(INITIAL_HAND_SIZE));
    });

    it('ground truth と一致する（獲得ありのステージ2・基底20枚のみで計算した ground truth）', () => {
      // 上のテストは強化が無いステージでしか検査していない。強化後のステージで、
      // ground truth 側は必ず `exp.initialDeckCards`（基底20枚固定）から計算し、
      // `+` を外した実装の出力と照合する。
      // 反復7 で獲得を強化（置き換え）にしたため枚数は変わらず、`exp.deckCards` を
      // シャッフルしても並びは同じになる（シャッフルは枚数だけに依存する）。
      // ここで守っているのは「強化を写しても並びが基底のシャッフルと一致する」こと。
      const seed = 42;
      let exp = startExpedition(preset, seed, randomFactory);
      exp = advanceStage(exp, { won: true, lifeLeft: 9 }, randomFactory);
      const offeredCard = exp.offer[0];
      if (offeredCard === undefined) {
        throw new Error('テストの前提が崩れている: 3択が空であってはならない');
      }
      exp = chooseAcquisition(exp, offeredCard);
      expect(exp.deckCards).toContain(`${offeredCard}+`); // 前提: 強化済み

      const combat = startStage(exp, randomFactory);
      const groundTruthRandom = createSeededRandom(derivedSeed(seed, 'shuffle', exp.stageIndex));
      const groundTruthShuffled = shuffle(exp.initialDeckCards, () => groundTruthRandom.random());

      expect(combat.deck.hand.map(upgradeBaseIdOf)).toEqual(groundTruthShuffled.slice(0, INITIAL_HAND_SIZE));
      expect(combat.deck.drawPile.map(upgradeBaseIdOf)).toEqual(groundTruthShuffled.slice(INITIAL_HAND_SIZE));
    });

    it('強化した札だけが違う2つの遠征でも、同じステージの初期手札は + を外せば同一である', () => {
      // 反復6 では獲得で枚数が変わるため、シード99などで偶然の一致が起きうる
      // ことを実測してシード5を選んだ。反復7 で獲得を強化（置き換え）にしてからは
      // 枚数が変わらないので、シードの選び方に意味は無い（シード5 はそのまま残す）。
      const seed = 5;
      const won = { won: true, lifeLeft: 9 };

      // 腕A・腕Bは同じシードから同じステージ1をクリアし、同じ3択を提示される
      // （advanceStage の派生シードは stageIndex にのみ依存するため）。
      const offeredA = advanceStage(startExpedition(preset, seed, randomFactory), won, randomFactory);
      const offeredB = advanceStage(startExpedition(preset, seed, randomFactory), won, randomFactory);
      expect(offeredA.offer).toEqual(offeredB.offer); // 前提: 同じ3択が出ている

      const firstChoice = offeredA.offer[0];
      const secondChoice = offeredA.offer[1];
      if (firstChoice === undefined || secondChoice === undefined) {
        throw new Error('テストの前提が崩れている: 3択に2種類以上の候補が必要');
      }

      // 腕Aと腕Bで、実際の獲得経路（chooseAcquisition）を通して
      // 違う札を獲得させる。これで「獲得した札だけが違う2つの遠征」になる。
      const expA = chooseAcquisition(offeredA, firstChoice);
      const expB = chooseAcquisition(offeredB, secondChoice);
      expect(expA.acquired).not.toEqual(expB.acquired); // 前提: 獲得内容が実際に違う
      expect(expA.deckCards.length).toBe(expB.deckCards.length); // 前提: 枚数の違いによる交絡ではない

      // P1 本体: 基底のシャッフルは獲得内容に依存しないので、
      // 次ステージの初期手札は腕A・腕Bで同一のはずである。
      const handA = startStage(expA, randomFactory).deck.hand.map(upgradeBaseIdOf);
      const handB = startStage(expB, randomFactory).deck.hand.map(upgradeBaseIdOf);
      expect(handA).toEqual(handB);
    });
  });
});
