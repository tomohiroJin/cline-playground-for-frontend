/**
 * 灰燼の城壁 - 札を選んでいる間の盤面の見せ方
 *
 * 選んでいる札と戦闘状態から、置けるマス・網目・射程の知らせを求める純粋関数。
 */
import type { CellPos, StageMap } from '../domain/board/stage-map';
import { getCardDefinition } from '../domain/cards/card-pool';
import { placementKindOf } from '../domain/cards/card-definition';
import type { CombatState } from '../domain/combat/combat-state';
import { placeableCells as computePlaceableCells } from '../domain/combat/placement';
import { buildPlates } from './board-plates';
import { placementMaskOf } from './placement-mask';

interface PlacementViewInput {
  state: CombatState;
  map: StageMap;
  selectedIndex: number | null;
  isPaused: boolean;
  /** 敵の射程が届く経路外セル */
  reachCells: readonly CellPos[];
}

export const placementViewOf = ({ state, map, selectedIndex, isPaused, reachCells }: PlacementViewInput) => {
  const placeableCells: CellPos[] = (() => {
    if (selectedIndex === null || isPaused) return [];
    const cardId = state.deck.hand[selectedIndex];
    if (cardId === undefined) return [];
    const card = getCardDefinition(cardId);
    if (placementKindOf(card) === 'none') return [];
    // 設置マスの規則が消え、カード種別ごとに置ける範囲が変わる（砦禁止・魔力炉は経路外限定等）。
    // 判定はドメイン（placement の placeableCells）に一元化し、ここでは呼ぶだけにする
    return computePlaceableCells(state, card, map);
  })();

  // 配置の要る札を選んでいる間（反復7 画面の寸法 §3.5）。射程の知らせ・影・網目の条件をここに揃える
  // getCardDefinition は未知の id で例外を投げる（card-pool.ts）ので、手札に無い添字は先に外す
  const selectedCardId = selectedIndex === null || isPaused ? undefined : state.deck.hand[selectedIndex];
  const selectedCard = selectedCardId === undefined ? undefined : getCardDefinition(selectedCardId);
  const isPlacing = selectedCard !== undefined && placementKindOf(selectedCard) !== 'none';
  // 魔力炉の配置待ちは domain の placeableCells が見ない（placement.ts の canPlaceAt）。
  // placeableCells は較正のシミュレーションも使うので、見せ方だけをここで変える
  const isWaiting = isPlacing && selectedCard.type === 'reactor' && state.placeCooldown > 0;
  const mask = placementMaskOf({
    map,
    placeable: placeableCells,
    occupied: buildPlates(state, map).map((plate) => plate.pos),
    isPlacing,
    isWaiting,
  });

  // 射程のセル（読み上げの「敵の射程内」と乗せたマスの知らせ）は守り手を選んでいる間だけ返す
  // （画面の寸法の設計書 §3.5.1 決まったこと1・§3.5.2。射程攻撃を受けるのは守り手だけ）。
  // 置けるセルの有無には結び付けない（配置待ちの間に守り手を選んでも返す）。網目の条件 isPlacing は変えない
  const isGuardPlacing = isPlacing && placementKindOf(selectedCard) === 'unit';
  const threatenedCells: readonly CellPos[] = isGuardPlacing ? reachCells : [];
  // 乗せたマスの影に使う札（§3.5.2）。魔力炉の配置待ちでも id は返す（影は見せる置けるセルが空なので出ない）
  const placingCardId = isPlacing ? selectedCardId : undefined;

  return {
    placeableCells,
    visiblePlaceableCells: mask.visiblePlaceable,
    blockedCells: mask.blocked,
    threatenedCells,
    placingCardId,
  };
};
