/**
 * 灰燼の城壁 - 遠征の開始とステージの開始（反復6・設計書 §4.4）
 *
 * **乱数はここでしか作らない。** そして単一ストリームではなく
 * 目的ごとの派生シードを使う——獲得する腕としない腕で、
 * 同じステージのシャッフルを共有させるため（設計書 §8.2 の G1）。
 *
 * 乱数オブジェクトを React の state / ref に置かないこと。
 * `StrictMode` で初期化子が二重に呼ばれ、ストリームが2回分進む。
 * ここは呼ばれるたびに派生シードから作り直すので冪等である。
 */
import type { SeededRandomFactory } from '../ports/random-port';
import { derivedSeed } from '../../domain/shared/derived-seed';
import { shuffle, INITIAL_HAND_SIZE, type DeckState } from '../../domain/cards/deck';
import { validateDeck, validateRuntimeDeck } from '../../domain/cards/deck-builder';
import { upgradedIdOf } from '../../domain/cards/card-upgrade';
import { createCombatState, type CombatState } from '../../domain/combat/combat-state';
import { previewExpeditionStages } from './preview-expedition';
import {
  createExpedition, currentStage, type ExpeditionState,
} from '../../domain/expedition/expedition-state';

/**
 * 強化した名前の札を `+` の id に写す（並びは変えない）
 *
 * 基底（構築時の12枚）をシャッフルした後にかけるので、並びは
 * 強化しない腕と同じになる（反実仮想の比較を保つ。設計書 §8.2 の G1）。
 */
const applyUpgrades = (cards: readonly string[], acquired: readonly string[]): string[] => {
  const upgraded = new Set(acquired);
  return cards.map((id) => (upgraded.has(id) ? upgradedIdOf(id) : id));
};

/**
 * 遠征を開始する。構築規則を満たさないデッキは契約違反
 *
 * `routeSeed` はステージの並びだけを決めるシード。再戦（同じ敵にもう一度挑む。Issue #460）で
 * 前の遠征の値を渡す。シャッフルと獲得の3択は常に `seed` から導くので、札は混ぜ直される。
 */
export const startExpedition = (
  initialDeck: readonly string[],
  seed: number,
  randomFactory: SeededRandomFactory,
  routeSeed: number = seed
): ExpeditionState => {
  const validation = validateDeck(initialDeck);
  if (!validation.isValid) {
    throw new Error(`デッキが構築規則を満たしていません: ${validation.errors.join(' / ')}`);
  }
  return createExpedition(seed, initialDeck, previewExpeditionStages(routeSeed, randomFactory));
};

/**
 * 現在のステージの戦闘状態を作る
 *
 * 検証は `validateRuntimeDeck`——`validateDeck` は強化した札（`+`）を
 * 未知として弾くため、強化した後のステージで必ず落ちる。
 */
export const startStage = (
  exp: ExpeditionState,
  randomFactory: SeededRandomFactory
): CombatState => {
  const stage = currentStage(exp);
  // `phase === 'stage'` を要求する理由（反復6 最終レビュー指摘 I8）:
  // 遷移ガードは `completeStage` / `presentOffer` / `declineOffer` /
  // `chooseAcquisition` がいずれも phase を厳格に見ているのに対し、
  // ここだけ `phase === 'ended'` の否定という緩い形だった。これだと
  // 獲得が未解決の `'offer'` フェーズでも次ステージの戦闘を作れてしまい、
  // 「獲得するか断るかを決めてから次へ進む」という遠征の進行規則を
  // すり抜けられる。`'stage'` を明示的に要求することで非対称を閉じる。
  //
  // 敗北による終了は `stageIndex` を進めない（`completeStage` 参照）ため、
  // `currentStage` は負けた直後のステージ定義をそのまま返し続け、
  // `!stage` だけでは「敗北で終了した遠征」を検出できない
  // （クリアによる終了は `stageIndex` が範囲外になるため `!stage` で検出できるが、
  // 敗北による終了はそうならない）。ブリーフ Step 3 の元コードはこの分岐を
  // 見落としており、Step 4 のテスト「終了した遠征では契約違反」が RED のまま
  // だった。ここで契約を明文化する。
  if (exp.phase !== 'stage' || !stage) {
    throw new Error('挑むステージがありません');
  }
  const validation = validateRuntimeDeck(exp.deckCards);
  if (!validation.isValid) {
    throw new Error(`遠征中のデッキが不正です: ${validation.errors.join(' / ')}`);
  }
  const shuffleRandom = randomFactory(derivedSeed(exp.seed, 'shuffle', exp.stageIndex));
  // **基底（構築時の12枚）だけをシャッフルし、その後で強化を写す。**
  // 並びは強化しない腕と同じになり、強化する腕としない腕を比較できる
  // （設計書 §8.2 の G1。反復6 は獲得札を山札の固定位置へ挿していた）。
  const shuffled = applyUpgrades(
    shuffle(exp.initialDeckCards, () => shuffleRandom.random()),
    exp.acquired
  );
  const deck: DeckState = {
    hand: shuffled.slice(0, INITIAL_HAND_SIZE),
    drawPile: shuffled.slice(INITIAL_HAND_SIZE),
    graveyard: [],
  };
  return createCombatState(deck, stage.waves, exp.life);
};
