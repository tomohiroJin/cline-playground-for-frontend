/**
 * 灰燼の城壁 - 遠征の状態（反復6・設計書 §4.1 / §4.3）
 *
 * ローグライト。3ステージ連続。ライフは持ち越し、負けたら遠征終了で
 * 強化した札も失う（強化は遠征ごとに戻る）。盤面の設置物はステージごとにリセットされる
 * （`CombatState` をステージごとに作り直すため、ここでは何もしない）。
 *
 * **`CombatState` は遠征を知らない。** 参照は一方向である（設計書 §4.2）。
 *
 * **乱数を持たない。** 獲得の3択を抽選するのは application 層で、
 * ここは `presentOffer` で結果を受け取るだけにしてある。
 * 遷移を `completeStage` / `presentOffer` / `chooseAcquisition` の3つに
 * 割っているのはこのためである。`completeStage` に rng を渡すと
 * domain が乱数を持つことになり、層別の設計が崩れる
 * （既存の `createDeck` が `RandomFn` を受け取るのと同じ方針）。
 */
import { applyAcquisition } from './acquisition';
import type { StageDefinition } from './stage-definition';
import type { LeakedGroup } from '../combat/leaked-enemies';
import { LIFE_INITIAL, STAGE_CLEAR_HEAL } from '../combat/combat-state';

export type ExpeditionPhase = 'stage' | 'offer' | 'ended';
export type ExpeditionOutcome = 'running' | 'cleared' | 'failed';

/** ステージの決着。`lifeLeft` は決着時点の残ライフ */
export interface StageResult {
  won: boolean;
  lifeLeft: number;
  /** そのステージで倒した敵の数。結果画面の振り返りに使う。較正は数えないので省ける */
  enemiesDefeated?: number;
  /** そのステージで砦に通した敵の内訳。結果画面の振り返りに使う（省ける理由は同じ） */
  leaks?: readonly LeakedGroup[];
}

export interface ExpeditionState {
  seed: number;
  stages: readonly StageDefinition[];
  /** これから挑む（または挑んでいる）ステージの添字 */
  stageIndex: number;
  /**
   * 構築時の20枚。**遠征を通じて変わらない。**
   *
   * シャッフルは常にこの配列に対して行い、その後で強化した名前の札を
   * `+` の id に写す（`startStage`）。並びは強化しない腕と同じになり、
   * 強化する腕としない腕を比較できる（設計書 §8.2 の G1）。
   */
  initialDeckCards: readonly string[];
  /** initialDeckCards を強化で置き換えたもの（20枚のまま）。表示と検証に使う */
  deckCards: readonly string[];
  life: number;
  /** 獲得の3択。空なら提示なし */
  offer: readonly string[];
  /** 強化した札の**基の id** の並び（強化した順） */
  acquired: readonly string[];
  /** 決着したステージの結果（挑んだ順）。`lifeLeft` は回復の前。結果画面の振り返りに使う */
  stageResults: readonly StageResult[];
  phase: ExpeditionPhase;
  outcome: ExpeditionOutcome;
}

export const createExpedition = (
  seed: number,
  initialDeck: readonly string[],
  stages: readonly StageDefinition[]
): ExpeditionState => ({
  seed,
  stages,
  stageIndex: 0,
  initialDeckCards: [...initialDeck],
  deckCards: [...initialDeck],
  life: LIFE_INITIAL,
  offer: [],
  acquired: [],
  stageResults: [],
  phase: 'stage',
  outcome: 'running',
});

export const currentStage = (exp: ExpeditionState): StageDefinition | undefined =>
  exp.stages[exp.stageIndex];

/**
 * ステージの決着を反映する
 *
 * 勝ち: ライフを持ち越して回復し、次のステージがあれば獲得の提示へ。
 *       **回復は `LIFE_INITIAL` を上限とする**——上限が無いと
 *       無失点のプレイでライフが際限なく増え、難度カーブが消える。
 * 負け: 遠征終了。
 */
export const completeStage = (exp: ExpeditionState, result: StageResult): ExpeditionState => {
  if (exp.phase !== 'stage') {
    throw new Error(
      exp.phase === 'ended' ? '遠征は既に終了しています' : '獲得の選択が終わっていません'
    );
  }
  const stageResults = [...exp.stageResults, { ...result }];
  if (!result.won) {
    return { ...exp, stageResults, life: result.lifeLeft, phase: 'ended', outcome: 'failed' };
  }
  const nextIndex = exp.stageIndex + 1;
  const healed = Math.min(LIFE_INITIAL, result.lifeLeft + STAGE_CLEAR_HEAL);
  if (nextIndex >= exp.stages.length) {
    return { ...exp, stageResults, life: healed, stageIndex: nextIndex, phase: 'ended', outcome: 'cleared' };
  }
  return { ...exp, stageResults, life: healed, stageIndex: nextIndex, phase: 'offer' };
};

/**
 * 抽選された3択を載せる（抽選そのものは application が行う）
 *
 * `phase` は変更しない——`completeStage` が非最終ステージの勝利で
 * 既に `'offer'` にしているため、ここでの役目は3択を載せることだけである。
 * `'offer'` フェーズ以外（`'ended'` を含む）からの呼び出しは契約違反とし、
 * 終了した遠征を提示フェーズへ復活させることを防ぐ。
 */
export const presentOffer = (
  exp: ExpeditionState,
  offer: readonly string[]
): ExpeditionState => {
  if (exp.phase !== 'offer') {
    throw new Error('獲得の提示中ではありません');
  }
  return { ...exp, offer: [...offer] };
};

/**
 * 3択を断る
 *
 * **UI には出さない。** 較正で「獲得しない腕」を回すために要る
 * （設計書 §8.2 の `noAcquire`）。獲得しない選択を人間に見せると
 * 判定項目2b の分母が壊れる。
 */
export const declineOffer = (exp: ExpeditionState): ExpeditionState => {
  if (exp.phase !== 'offer') {
    throw new Error('獲得の提示中ではありません');
  }
  return { ...exp, offer: [], phase: 'stage' };
};

/** 3択から1つを選んで強化する（名前は反復6 の「獲得」のまま） */
export const chooseAcquisition = (exp: ExpeditionState, cardId: string): ExpeditionState => {
  if (exp.phase !== 'offer') {
    throw new Error('獲得の提示中ではありません');
  }
  return {
    ...exp,
    deckCards: applyAcquisition(exp.deckCards, exp.offer, cardId),
    acquired: [...exp.acquired, cardId],
    offer: [],
    phase: 'stage',
  };
};
