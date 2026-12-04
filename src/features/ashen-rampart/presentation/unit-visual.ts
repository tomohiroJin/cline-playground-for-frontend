/**
 * 灰燼の城壁 - カードの視覚表現マッピング（純粋）
 *
 * enemy-visual.ts の対称物。札の見分けは札の絵（art/card-art.tsx）が受け持ち、
 * ここは役割・大きさ（コスト）・名前だけを持つ。以前の「漢字1字」と
 * 「役割ごとの形（clip-path）」は札の絵に置き換えた（見た目の作り直しの計画 Task 3・5）。
 */
import type { CardDefinition } from '../domain/cards/card-definition';
import { getCardDefinition } from '../domain/cards/card-pool';

export type UnitRole =
  | 'attacker'
  | 'support'
  | 'wall'
  | 'trap'
  | 'reactor'
  | 'ember'
  | 'spell'
  | 'levy';

export interface UnitVisual {
  name: string;
  role: UnitRole;
  /** セル辺に対する台座の辺長（%） */
  sizePct: number;
  /**
   * 横長プレートにするか（石壁のみ）
   *
   * サイズはコスト＝投資額を表すため、コスト1でHP60の石壁は小さくなる。
   * 横長にして面積を稼ぎ「硬さ」の直感との乖離を緩和する（設計書 §4.3）。
   */
  isWide: boolean;
}

const SIZE_BASE_PCT = 45;
const SIZE_PER_COST_PCT = 8;

/** コスト（投資額）を台座の辺長（セル辺に対する%）へ写す */
export const sizePctOf = (cost: number): number => SIZE_BASE_PCT + SIZE_PER_COST_PCT * cost;

/**
 * カードの役割を導出する
 *
 * 3つの塔系（攻撃塔・支援塔・壁）は damage と aura の有無で排他に分かれる。
 * 篝火・鍛冶場・石壁はいずれも damage 0 で、石壁だけ aura を持たない。
 */
export const roleOf = (card: CardDefinition): UnitRole => {
  if (card.type === 'trap') return 'trap';
  if (card.type === 'reactor') return 'reactor';
  if (card.type === 'ember') return 'ember';
  if (card.type === 'spell') return 'spell';
  if (card.type === 'levy') return 'levy';
  const tower = card.tower;
  if (!tower) throw new Error(`塔の性能を持たないカードIDです: ${card.id}`);
  if (tower.damage > 0) return 'attacker';
  if (tower.aura) return 'support';
  return 'wall';
};

export const getUnitVisual = (cardId: string): UnitVisual => {
  const card = getCardDefinition(cardId);
  const role = roleOf(card);
  return { name: card.name, role, sizePct: sizePctOf(card.cost), isWide: role === 'wall' };
};

const ROLE_LABELS: Readonly<Record<UnitRole, string>> = {
  attacker: '攻撃塔',
  support: '支援塔',
  wall: '壁',
  trap: '罠',
  reactor: '魔力炉',
  ember: '燠火',
  spell: '呪文',
  levy: '徴発',
};

/** 役割の日本語ラベル（aria-label と能力チップで使う） */
export const roleLabelOf = (role: UnitRole): string => ROLE_LABELS[role];
