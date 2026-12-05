/**
 * 灰燼の城壁 - 反実仮想の再生（反復6・設計書 §8.2.6）
 *
 * 撤回された `G1` の事前登録第2条を実装する:
 * 「同一シード・同一操作列を再生し、獲得札だけを抜いて結果が変わるかを見る」。
 * 段階A は代わりに4戦略の勝率を比べており、条文を実行していなかった（§8.2.4(a)）。
 *
 * 遠征を1度走らせて各提示の内容と各回の選択を記録し、その選択列を
 * **最後の1回だけ**差し替えて再生する。最後に限るのは、それ以降に提示が
 * 無いため下流が乖離しないからである（§8.2.4(g)-3）。
 */
import type { Strategy } from '../../domain/combat/run-simulation';
import type { SeededRandomFactory } from '../ports/random-port';
import {
  simulateExpedition,
  type AcquireStrategy,
  type ExpeditionSimulationResult,
} from './expedition-simulation';

/**
 * 既定の反実仮想の獲得: 最後の提示から、実ランで取った札以外の先頭
 *
 * 反復7 段階3 で、要求軸を使う腕（`worstDemandAcquire` / `axisWorstAcquire` /
 * `costWorstAcquire`）を消した。獲得が強化（札の置き換え）になり、ステージも要求軸を
 * 宣言しなくなったので「軸の悪い札」が意味を失った（設計書 2026-12-06 §7.1）。
 * 差し替え先は「実ランと違う札」であれば足り、提示の順（決定的）の先頭を取る。
 */
const firstOtherThan = (offer: readonly string[], taken: string | undefined): string | undefined =>
  offer.find((id) => id !== taken);

export interface CounterfactualInput {
  initialDeck: readonly string[];
  seed: number;
  strategy: Strategy;
  acquire: AcquireStrategy;
  randomFactory: SeededRandomFactory;
  /** 最後の提示で差し替える先の戦略。省略時は「実ランで取った札以外の先頭」 */
  counterfactualAcquire?: AcquireStrategy;
}

export interface CounterfactualPair {
  /** 基準となる実ラン */
  actual: ExpeditionSimulationResult;
  /** 最後の獲得を抜いた再生（`G1a`）。獲得が1度も無ければ undefined */
  ablated: ExpeditionSimulationResult | undefined;
  /** 最後の提示を反実仮想側の獲得戦略（`counterfactualAcquire`）で取り直した再生（`G1b`）。差し替え先が無ければ undefined */
  swapped: ExpeditionSimulationResult | undefined;
  lastOffer: readonly string[] | undefined;
  /**
   * 何回目の提示を差し替えたか（0始まり）
   *
   * **提示 i はステージ i の後に起きるので、影響を受けるのはステージ i+1 以降である。**
   * ステージ i 以前の結果は両腕で完全に一致していなければならない（前提 P1・P3・P4）。
   * この添字が無いと、テストは「どこまでが一致すべきか」を知れない。
   */
  lastOfferIndex: number | undefined;
  lastTaken: string | undefined;
  swappedTo: string | undefined;
  /**
   * 反実仮想が交絡していないか
   *
   * **`false` の組を測定に使ってはならない。** §8.2.4(g)-3 の「下流に乖離が
   * 生じない」という論証は、抜く獲得がその遠征の**最後の提示**であるときにしか
   * 成り立たない。ステージ2 で敗北した遠征では最後の獲得はステージ1 後の提示であり、
   * 再生でステージ2 に勝つと実ランには存在しなかった2回目の提示が現れる。
   */
  isClean: boolean;
}

/** 記録した選択列をそのまま再生する獲得戦略。範囲外は「取らない」 */
const scriptedAcquire = (script: readonly (string | undefined)[]): AcquireStrategy => {
  let index = 0;
  return () => script[index++];
};

interface Recording {
  result: ExpeditionSimulationResult;
  offers: string[][];
  choices: (string | undefined)[];
}

const record = (input: CounterfactualInput): Recording => {
  const offers: string[][] = [];
  const choices: (string | undefined)[] = [];
  const wrapped: AcquireStrategy = (offer, deck) => {
    offers.push([...offer]);
    const chosen = input.acquire(offer, deck);
    choices.push(chosen);
    return chosen;
  };
  return { result: simulateExpedition({ ...input, acquire: wrapped }), offers, choices };
};

/** 記録した選択列の一部を差し替えて再生し、提示回数が増えていないかも返す */
const replay = (
  input: CounterfactualInput,
  script: readonly (string | undefined)[]
): { result: ExpeditionSimulationResult; offerCount: number } => {
  let offerCount = 0;
  const scripted = scriptedAcquire(script);
  const counting: AcquireStrategy = (offer, deck) => {
    offerCount++;
    return scripted(offer, deck);
  };
  return {
    result: simulateExpedition({ ...input, acquire: counting }),
    offerCount,
  };
};

export const runCounterfactual = (input: CounterfactualInput): CounterfactualPair => {
  const { result: actual, offers, choices } = record(input);

  const lastIndex = choices.reduce(
    (found, choice, index) => (choice === undefined ? found : index),
    -1
  );
  const empty = {
    actual,
    ablated: undefined,
    swapped: undefined,
    lastOffer: undefined,
    lastOfferIndex: undefined,
    lastTaken: undefined,
    swappedTo: undefined,
    isClean: false,
  };
  if (lastIndex < 0) return empty;

  const lastOffer = offers[lastIndex] ?? [];
  const lastTaken = choices[lastIndex];
  // 抜く獲得より後に提示があった遠征は交絡している（上の isClean の説明を参照）
  const isLastOffer = lastIndex === offers.length - 1;

  const ablatedScript = [...choices];
  ablatedScript[lastIndex] = undefined;
  const ablated = replay(input, ablatedScript);

  const counterfactualPick = input.counterfactualAcquire
    ? input.counterfactualAcquire(lastOffer, [])
    : firstOtherThan(lastOffer, lastTaken);
  const swappedTo = counterfactualPick === lastTaken ? undefined : counterfactualPick;
  const swapped = swappedTo === undefined
    ? undefined
    : replay(input, choices.map((c, i) => (i === lastIndex ? swappedTo : c)));

  // 再生で提示が増えていたら、実ランに無かった選択が生まれている
  const noExtraOffers =
    ablated.offerCount === offers.length
    && (swapped === undefined || swapped.offerCount === offers.length);

  return {
    actual,
    ablated: ablated.result,
    swapped: swapped?.result,
    lastOffer,
    lastOfferIndex: lastIndex,
    lastTaken,
    swappedTo,
    isClean: isLastOffer && noExtraOffers,
  };
};
