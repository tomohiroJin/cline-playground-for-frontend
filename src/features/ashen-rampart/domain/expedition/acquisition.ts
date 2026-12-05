/**
 * 灰燼の城壁 - 獲得＝強化（反復6・設計書 §4.1 / §5.5、反復7・強化の設計書 §5）
 *
 * ステージ間に3択から「持っている札のどれを強化するか」を選ぶ。
 * 選んだ名前の札はデッキの**すべて**が `<基の id>+` に置き換わる。
 * デッキは 12 枚のまま増えない。強化は札の名前ごとに1回まで。
 *
 * **選ばなかった2つはログに記録する**（`card_upgraded` の `offered`）。
 * 選択の情報量は「何を取ったか」ではなく **「何を捨てたか」** の側にある。
 */
import type { RandomFn } from '../shared/random';
import { ACQUIRABLE_CARD_IDS } from '../cards/card-pool';
import { isUpgradedId, upgradeBaseIdOf, upgradedIdOf } from '../cards/card-upgrade';

/** 獲得の選択肢の枚数 */
export const OFFER_SIZE = 3;

/**
 * 強化の3択を作る
 *
 * 候補は「デッキにある札の**基の id** のうち、デッキに `+` 版が無く、
 * `retired` でないもの」（`CARD_IDS` の順で重複なし）。
 * 候補が `OFFER_SIZE` に満たない場合はあるだけ返す（例外にしない）——
 * 0 なら呼び出し側の「候補0枚」の扱い（`declineOffer`）に落ちる。
 *
 * rng は**候補を1枚選ぶごとに1回**引く。
 */
export const buildOffer = (deckCards: readonly string[], rng: RandomFn): string[] => {
  const owned = new Set(deckCards.map(upgradeBaseIdOf));
  const upgraded = new Set(deckCards.filter(isUpgradedId).map(upgradeBaseIdOf));

  const candidates = ACQUIRABLE_CARD_IDS.filter((id) => owned.has(id) && !upgraded.has(id));

  const remaining = [...candidates];
  const offer: string[] = [];
  while (offer.length < OFFER_SIZE && remaining.length > 0) {
    const index = Math.min(remaining.length - 1, Math.floor(rng() * remaining.length));
    const [picked] = remaining.splice(index, 1);
    if (picked !== undefined) offer.push(picked);
  }
  return offer;
};

/**
 * 3択から1つを選んで強化する。提示に無い札は契約違反
 *
 * デッキの `cardId`（基の id）をすべて `upgradedIdOf(cardId)` に置き換える。
 * 枚数と並びは変えない。
 */
export const applyAcquisition = (
  deckCards: readonly string[],
  offer: readonly string[],
  cardId: string
): string[] => {
  if (!offer.includes(cardId)) {
    throw new Error(`提示されていないカードです: ${cardId}`);
  }
  const upgraded = upgradedIdOf(cardId);
  return deckCards.map((id) => (id === cardId ? upgraded : id));
};
