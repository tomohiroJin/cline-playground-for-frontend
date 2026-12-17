/**
 * 灰燼の城壁 - 軸ノックアウトの監査で使う道具（設計書 §8.2.15）
 *
 * `knockout-cards.ts` が「変種を作る」責務、ここが「デッキへ当てる」責務。
 * 分けてあるのは、前者が `card-pool` を import できない葉である必要があるため。
 */
import { KNOCKOUT_CARD_IDS } from '../cards/card-pool';
import { knockoutIdOf } from '../cards/knockout-cards';
import { axesOf, type DemandAxis } from './stage-definition';

const KNOCKOUT_ID_SET: ReadonlySet<string> = new Set(KNOCKOUT_CARD_IDS);

/**
 * その軸を持つ札を、同じ位置で変種へ差し替える
 *
 * **位置を保つことが要点である。** `createDeck` のシャッフル（Fisher-Yates）は
 * 配列の長さぶんだけ乱数を引き、中身に依存しない。したがって位置を保てば、
 * 同じシードで基準腕とノックアウト腕のシャッフル結果が1対1に対応する。
 * **フィルタして末尾に足す実装にしてはならない**（対応が壊れて陰性対照が成立しなくなる）。
 *
 * **置き換え対象は `axesOf` で自ら判定し、置き換え先は自ら存在を検査する。**
 * 旧実装は ID 集合のメンバーシップ（`KNOCKOUT_ID_SET.has(variantId)`）だけで
 * 判定していた——変種の導出が1件でも欠けると、その軸を持つ札は静かに
 * 基礎札のまま残り、**処置されていない腕を処置腕と呼んで測定が進んでしまう**
 * （最終レビュー I2）。`deriveKnockouts` は導出失敗を例外にせず `failures` へ
 * 逃がす設計（I3）に変えたので、その逃げ道をここで塞ぐ。`axesOf(id)` が
 * その軸を持つと言っているのに変種が無いのは、`knockout-cards.ts` の
 * 導出漏れであり、ノックアウト腕を組む段階で気づかなければならない。
 */
export const knockoutDeck = (cards: readonly string[], axis: DemandAxis): string[] =>
  cards.map((id) => {
    if (!axesOf(id).includes(axis)) return id;
    const variantId = knockoutIdOf(axis, id);
    if (!KNOCKOUT_ID_SET.has(variantId)) {
      throw new Error(`変種が導出されていません: ${id} / ${axis}`);
    }
    return variantId;
  });

/**
 * 監査の主要デッキ（全軸充足20枚・設計書 §8.2.15(e)）。反復8 でデッキが20枚に戻ったため、
 * 12枚版に魔力炉+3・石壁+1・弩砲+1・火砲台+1・弓兵+1・棘罠+1 を足して作り直した
 *
 * | 軸 | 提供する札 |
 * |---|---|
 * | block | 石壁×3 |
 * | anti-air | 弩砲×3, 落網×1 |
 * | mass-answer | 火砲台×3 |
 * | heavy-hit | 火砲台×3 |
 *
 * **業火を入れない。** 当時は再点火が `getCardDefinition('ember-blast')` を ID 直書きで
 * 引き、変種を置いても2回目以降は基礎の半径2・8ダメージに戻った（§8.2.15(a)2）。
 * 反復7 の強化で `PlacedEmber` が `cardId` を持ち、再点火も設置した札の定義を
 * 引くようになった（欠陥自体は解消済み）。それでも本デッキへは加えていない
 * （監査デッキの構成の見直しは強化の範囲外）。
 * **徹甲弩を入れない。** 反復7 段階2 で `applyPiercingDamage` が `canTowerHit` を
 * 通すようになり、`hitsFlying → false` で対空が正しく消えるようになった
 * （§8.2.15(a)5 の欠陥自体は解消済み）。それでも本デッキへは加えていない
 * （デッキ構成の見直しは反復7 段階2 のこのタスクの範囲外）。
 *
 * 軸を1つも持たない札は 魔力炉×6・棘罠×2・弓兵×2 の計10枚。処置が掛かるのは残り10枚である。
 */
export const AUDIT_FULL_DECK: readonly string[] = [
  'reactor',
  'reactor',
  'reactor',
  'reactor',
  'reactor',
  'reactor',
  'stone-wall',
  'stone-wall',
  'stone-wall',
  'ballista',
  'ballista',
  'ballista',
  'cannon-tower',
  'cannon-tower',
  'cannon-tower',
  'snare-net',
  'spike-trap',
  'spike-trap',
  'arrow-tower',
  'arrow-tower',
];
