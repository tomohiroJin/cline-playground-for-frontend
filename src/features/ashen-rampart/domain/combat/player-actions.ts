/**
 * プレイヤー操作の適用（1 tick の最初の段階）
 */
import type { CellPos, StageMap } from '../board/stage-map';
import { placementKindOf, type CardDefinition } from '../cards/card-definition';
import { getCardDefinition } from '../cards/card-pool';
import { discardFromHand, peekTop, takeFromPeek } from '../cards/deck';
import type { DeckState } from '../cards/deck';
import { PLACE_COOLDOWN_TICKS } from './combat-state';
import type {
  CombatState,
  PlacedEmber,
  PlacedReactor,
  PlacedTrap,
  PlacedUnit,
  TickEvent,
} from './combat-state';
import { canPlaceAt } from './placement';

/** プレイヤーがその tick に行った操作 */
export type PlayerAction =
  | { kind: 'play-card'; handIndex: number; pos?: CellPos }
  | { kind: 'reactivate'; emberIndex: number }
  | { kind: 'choose-levy'; optionIndex: number }
  | { kind: 'discard'; handIndex: number };

/** 業火・燠火の即時ダメージ予約（罠・射撃より先に確定し、後段でまとめて反映する） */
export interface PendingBlast {
  pos: CellPos;
  radius: number;
  damage: number;
  /** 発生源の燠火 index。撃破の帰属に使う */
  emberIndex: number;
}

/**
 * 「プレイヤー操作」段階の作業用下書き。1 tick 分の操作をすべて畳み込む間だけ存在し、
 * 各操作ハンドラがこれを直接書き換える（tick 内部の一時作業状態であり外部状態ではない）。
 */
interface ActionsDraft {
  events: TickEvent[];
  mana: number;
  deck: DeckState;
  placeCooldown: number;
  slowUntilTick: number;
  slowMultiplier: number;
  units: PlacedUnit[];
  traps: PlacedTrap[];
  reactors: PlacedReactor[];
  embers: PlacedEmber[];
  blasts: PendingBlast[];
  /** この tick に配置・再点火した燠火の index（クールダウン減算の対象外にする） */
  freshEmberIndices: Set<number>;
  /** 徴発で提示中の候補。空配列なら選択待ちなし */
  levyOptions: string[];
}

/** 燠火の再点火操作を適用する（クールダウン中なら何もしない） */
const applyReactivate = (
  draft: ActionsDraft,
  action: Extract<PlayerAction, { kind: 'reactivate' }>
): void => {
  const ember = draft.embers[action.emberIndex];
  if (!ember || ember.cooldownLeft > 0) return;
  const spec = getCardDefinition(ember.cardId).ember;
  if (!spec) return;
  draft.embers[action.emberIndex] = { ...ember, cooldownLeft: spec.cooldownTicks };
  draft.freshEmberIndices.add(action.emberIndex);
  draft.blasts.push({
    pos: ember.pos,
    radius: spec.radius,
    damage: spec.damage,
    emberIndex: action.emberIndex,
  });
  draft.events.push({ kind: 'ember', emberIndex: action.emberIndex });
};

/** カード使用の効果を種別ごとに盤面へ反映する（コスト・クールダウン確定後） */
const applyCardEffect = (
  draft: ActionsDraft,
  card: CardDefinition,
  cardId: string,
  pos: CellPos | undefined,
  tick: number
): void => {
  if (card.type === 'tower' && pos && card.tower) {
    draft.units.push({ cardId, pos, hp: card.tower.hp, maxHp: card.tower.hp, cooldownLeft: 0 });
  } else if (card.type === 'trap' && pos && card.trap) {
    draft.traps.push({ cardId, pos, usesLeft: card.trap.uses, hitEnemyIds: [] });
  } else if (card.type === 'reactor' && pos && card.reactor) {
    draft.reactors.push({ cardId, pos, ticksToMana: card.reactor.intervalTicks });
  } else if (card.type === 'ember' && pos && card.ember) {
    draft.embers.push({ cardId, pos, cooldownLeft: card.ember.cooldownTicks });
    draft.freshEmberIndices.add(draft.embers.length - 1);
    draft.blasts.push({
      pos,
      radius: card.ember.radius,
      damage: card.ember.damage,
      emberIndex: draft.embers.length - 1,
    });
  } else if (card.type === 'spell' && card.spell) {
    draft.slowUntilTick = tick + card.spell.durationTicks;
    draft.slowMultiplier = card.spell.speedMultiplier;
  } else if (card.type === 'levy' && card.levy) {
    const peeked = peekTop(draft.deck, card.levy.peekCount);
    draft.deck = peeked.deck;
    draft.levyOptions = peeked.options;
  }
};

/**
 * 手札から1枚を能動的に捨てる
 *
 * コストもクールダウンも消費しない。**ドローは早まらない**
 * （ドローは DRAW_INTERVAL_TICKS の時間駆動）ため、「捨てて回す」戦術は
 * 成立せず、効果は手札の枠を空けることに限定される。有限デッキという
 * 前提を緩めないための意図的な設計（設計書 §5.3）。
 *
 * 成立したときだけ `discarded` イベントを積む。捨札の挙動自体は変わらない
 * （イベントを足しただけ）。判定項目1 を「押した回数」ではなく
 * 「実際に捨てた回数」で数えるための唯一の根拠になる。
 *
 * `handIndex` も成立時の値をイベントへ載せる（反復6・設計書 §4.4）。
 * `action.handIndex` は呼び出し側が押した時点の添字にすぎず、同一 tick に
 * 複数の捨札要求が処理された場合、先に処理された捨札で手札が詰まって
 * 後続の添字がずれうる。ここで弾かれた（cardId === undefined）場合は
 * イベントを積まないため、呼び出し側は「成立した添字」だけを受け取る。
 */
const applyDiscard = (
  draft: ActionsDraft,
  action: Extract<PlayerAction, { kind: 'discard' }>
): void => {
  const cardId = draft.deck.hand[action.handIndex];
  if (cardId === undefined) return;
  draft.deck = discardFromHand(draft.deck, action.handIndex);
  draft.events.push({ kind: 'discarded', cardId, handIndex: action.handIndex });
};

/**
 * カード使用操作を適用する（手札・カード種別・マナ・設置可否を順に検査）
 *
 * **配置クールダウンは魔力炉だけに課す。**
 * 他の札はマナが唯一の律速になる。「マナがあるのに置けない」ことが、
 * 溜めて一気に置くか少しずつ置くかという戦略の選択を消していたため（反復2 #1）。
 * 徴発・時泥のような即時札はもともと盤面を占有しないため対象外だった。
 */
const applyPlayCard = (
  draft: ActionsDraft,
  state: CombatState,
  map: StageMap,
  tick: number,
  action: Extract<PlayerAction, { kind: 'play-card' }>
): void => {
  const cardId = draft.deck.hand[action.handIndex];
  if (cardId === undefined) {
    draft.events.push({ kind: 'rejected', reason: 'target' });
    return;
  }
  const card = getCardDefinition(cardId);
  const needsPlacement = placementKindOf(card) !== 'none';
  const usesCooldown = card.type === 'reactor';
  if (usesCooldown && draft.placeCooldown > 0) {
    draft.events.push({ kind: 'rejected', reason: 'cooldown' });
    return;
  }
  if (card.type === 'levy' && draft.levyOptions.length > 0) {
    draft.events.push({ kind: 'rejected', reason: 'pending' });
    return;
  }
  if (card.cost > draft.mana) {
    draft.events.push({ kind: 'rejected', reason: 'mana' });
    return;
  }
  if (needsPlacement && (!action.pos || !canPlaceAt(state, card, action.pos, map))) {
    draft.events.push({ kind: 'rejected', reason: 'target' });
    return;
  }
  // ここから確定
  draft.mana -= card.cost;
  draft.deck = discardFromHand(draft.deck, action.handIndex);
  if (usesCooldown) draft.placeCooldown = PLACE_COOLDOWN_TICKS;
  draft.events.push({ kind: 'played', cardId, pos: action.pos });
  applyCardEffect(draft, card, cardId, action.pos, tick);
};

/**
 * プレイヤー操作を適用する（1 tick の最初の段階）
 *
 * 後続の全段階（マナ生成〜勝敗判定）はこの結果を土台にするため、最初に確定させる。
 * カード使用・燠火再点火の受理／却下判定・カード効果の反映をここに集約する。
 */
export const applyActions = (
  state: CombatState,
  actions: readonly PlayerAction[],
  map: StageMap,
  tick: number
): ActionsDraft => {
  const draft: ActionsDraft = {
    events: [],
    mana: state.mana,
    deck: state.deck,
    placeCooldown: Math.max(0, state.placeCooldown - 1),
    slowUntilTick: state.slowUntilTick,
    slowMultiplier: state.slowMultiplier,
    units: [...state.units],
    traps: [...state.traps],
    reactors: [...state.reactors],
    embers: [...state.embers],
    blasts: [],
    freshEmberIndices: new Set<number>(),
    levyOptions: state.levyOptions,
  };

  actions.forEach((action) => {
    if (action.kind === 'reactivate') {
      applyReactivate(draft, action);
    } else if (action.kind === 'choose-levy') {
      if (draft.levyOptions.length === 0) return;
      const chosen = draft.levyOptions[action.optionIndex];
      const handSizeBefore = draft.deck.hand.length;
      draft.deck = takeFromPeek(draft.deck, draft.levyOptions, action.optionIndex);
      // 手札が増えていなければ、選んだ札は上限のため墓地へ落ちている。
      // 引いた札が入らないという点で通常のドローの溢れと同じ事象なので、同じ対価を払う
      // （設計書 §5.0）。選ばなかった残りは徴発そのものの代償なので対価はない。
      if (chosen !== undefined && draft.deck.hand.length === handSizeBefore) {
        draft.events.push({ kind: 'overflow', cardId: chosen, origin: 'levy' });
      }
      draft.levyOptions = [];
    } else if (action.kind === 'discard') {
      applyDiscard(draft, action);
    } else {
      applyPlayCard(draft, state, map, tick, action);
    }
  });

  return draft;
};
