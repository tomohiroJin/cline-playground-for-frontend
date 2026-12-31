/**
 * 迷宮の残響 - イベント処理ユーティリティ
 *
 * イベント選択・選択肢処理・バリデーション等の純粋関数群。
 *
 */
import { invariant } from '../contracts/invariants';
import { evalCondCompat } from './condition';
import { CFG } from '../constants/config';
import { applyModifiers, applyChangesToPlayer, computeDrain, classifyImpact } from '../services/combat-service';
import type { Player } from '../models/player';
import type { DifficultyDef } from '../models/difficulty';
import { shuffleWith } from './random';
import type { RandomSource } from './random';
import type { FxState } from '../models/unlock';
import type { MetaState } from '../models/meta-state';
import type { EventTypeDef } from '../constants/event-type-defs';

/**
 * アウトカム（イベント結果）
 *
 * イベントデータで頻繁に使用されるため、
 * プロパティ名はデータサイズ削減を目的に短縮形を採用している。
 */
export interface Outcome {
  /** condition — アウトカム適用条件（"default" | "hp>30" | "status:負傷" 等） */
  c: string;
  /** result — 結果テキスト */
  r: string;
  /** HP変化量（正:回復、負:ダメージ） */
  hp?: number;
  /** MN(精神力)変化量 */
  mn?: number;
  /** INF(情報値)変化量 */
  inf?: number;
  /** flag — フラグ文字列（"chain:xxx" | "add:負傷" 等） */
  fl?: string;
}

/** 選択肢 */
export interface Choice {
  /** text — 選択肢の表示テキスト */
  t: string;
  /** outcomes — アウトカム配列（条件分岐対応） */
  o: Outcome[];
}

/**
 * 条件を評価してアウトカムを決定する（旧evalCond互換）
 */
const resolveOutcome = (choice: Choice, player: Player, fx: FxState): Outcome => {
  invariant(choice?.o?.length > 0, "resolveOutcome", "choice must have outcomes");
  for (const o of choice.o) {
    if (o.c !== "default" && evalCondCompat(o.c, player, fx)) return o;
  }
  return choice.o.find(o => o.c === "default") ?? choice.o[0];
};

/** 体力・精神の減少だけを揺らす（回復と情報は変えない） */
const swingLosses = (outcome: Outcome, swing: number): Outcome => {
  const scale = (value: number | undefined) => (value !== undefined && value < 0 ? value * swing : value);
  return swing === 1 ? outcome : { ...outcome, hp: scale(outcome.hp), mn: scale(outcome.mn) };
};

/** イベント定義 */
export interface GameEvent {
  id: string;
  /** floors — 出現フロア番号の配列 */
  fl: number[];
  /** type — イベント種別（EVENT_TYPE のキー） */
  tp: string;
  /** situation — シーン説明テキスト */
  sit: string;
  /** choices — 選択肢の配列 */
  ch: Choice[];
  /** チェイン専用イベントかどうか（通常選出の対象外） */
  chainOnly?: boolean;
  /** メタ状態に基づく出現条件 */
  metaCond?: (meta: MetaState) => boolean;
  /** この残響圧以上で出現可能（亡霊イベント用） */
  minPressure?: number;
}

/**
 * チェインフラグをパース。
 * @returns チェインイベントID or null
 */
export const parseChainFlag = (flag: string | undefined | null): string | null => {
  if (!flag) return null;
  if (flag.startsWith("chain:")) return flag.slice(6);
  return null;
};

/** 状態異常を実際に付ける・治すフラグか。もう無い異常の回復や、かかり済みの異常は false */
const changesStatus = (flag: string, statuses: readonly string[]): boolean => {
  if (flag.startsWith(CFG.STATUS_FLAG_ADD_PREFIX)) return !statuses.includes(flag.slice(CFG.STATUS_FLAG_ADD_PREFIX.length));
  if (flag.startsWith(CFG.STATUS_FLAG_REMOVE_PREFIX)) return statuses.includes(flag.slice(CFG.STATUS_FLAG_REMOVE_PREFIX.length));
  return true;
};

/** processChoice の入力パラメータ */
export interface ProcessChoiceParams {
  readonly event: GameEvent;
  readonly choiceIdx: number;
  readonly player: Player;
  readonly fx: FxState;
  readonly diff: DifficultyDef | null;
  /** 体力・精神の減少に掛ける揺らぎ（既定1。高い残響圧で rollDamageSwing の値を渡す） */
  readonly damageSwing?: number;
}

/**
 * プレイヤーの選択を処理 — 純粋計算、副作用なし。
 * @pre event と player が non-null、0 <= choiceIdx < event.ch.length
 * @post UI コールバックに必要な全派生データを返す
 */
export const processChoice = ({ event, choiceIdx, player, fx, diff, damageSwing = 1 }: ProcessChoiceParams) => {
  invariant(event && player, "processChoice", "event and player required");
  invariant(choiceIdx >= 0 && choiceIdx < event.ch.length, "processChoice", `invalid index ${choiceIdx}`);
  const choice  = event.ch[choiceIdx];
  const outcome = resolveOutcome(choice, player, fx);
  const mods    = applyModifiers(swingLosses(outcome, damageSwing), fx, diff, player.statuses);
  const chainId = parseChainFlag(outcome.fl ?? null);
  let playerFlag: string | null = chainId ? null : (outcome.fl ?? null);
  if (playerFlag && !changesStatus(playerFlag, player.statuses)) playerFlag = null;
  if (fx.curseImmune && playerFlag === "add:呪い") playerFlag = null;
  const updated  = applyChangesToPlayer(player, mods, playerFlag);
  const { player: afterDrain, drain } = computeDrain(updated, fx, diff);
  // 脱出できた者は生きている。代償で 0 になっても 1 は残す（determineEnding の前提でもある）
  const drained = outcome.fl === 'escape'
    ? { ...afterDrain, hp: Math.max(1, afterDrain.hp), mn: Math.max(1, afterDrain.mn) }
    : afterDrain;
  const impact   = classifyImpact(mods.hp, mods.mn);
  /** 画面に出すフラグ。起きなかった状態異常の変化は含まない */
  const shownFlag = chainId ? outcome.fl : (playerFlag ?? undefined);
  return { choice, outcome, mods, chainId, playerFlag, shownFlag, drained, drain, impact };
};

/** ロード時にイベントデータをバリデーション（フェイルファスト DbC） */
export const validateEvents = (events: GameEvent[], eventTypes: Record<string, EventTypeDef>): GameEvent[] => {
  for (const e of events) {
    invariant(e.id, "validateEvents", "Event missing id");
    invariant(Array.isArray(e.fl) && e.fl.length > 0, "validateEvents", `${e.id}: floors must be non-empty array`);
    invariant(eventTypes[e.tp], "validateEvents", `${e.id}: unknown type "${e.tp}"`);
    invariant(Array.isArray(e.ch) && e.ch.length > 0, "validateEvents", `${e.id}: choices required`);
    for (const ch of e.ch) {
      invariant(ch.t, "validateEvents", `${e.id}: choice missing text`);
      invariant(Array.isArray(ch.o) && ch.o.length > 0, "validateEvents", `${e.id}: "${ch.t}" must have outcomes`);
    }
  }
  return events;
};

/** eligibleEvents の入力パラメータ */
export interface EligibleEventsParams {
  readonly events: readonly GameEvent[];
  readonly floor: number;
  readonly usedIds: readonly string[];
  readonly meta: MetaState;
  /** 残響圧（minPressure ゲート用、既定0） */
  readonly pressure?: number;
}

/** 今の階層で抽選の対象になるイベントを返す */
export const eligibleEvents = ({ events, floor, usedIds, meta, pressure = 0 }: EligibleEventsParams): GameEvent[] =>
  events.filter(e =>
    e.fl.includes(floor) && !usedIds.includes(e.id) && !e.chainOnly
    && (!e.metaCond || e.metaCond(meta))
    && (!e.minPressure || pressure >= e.minPressure)
  );

/** pickEvent の入力パラメータ */
export interface PickEventParams extends EligibleEventsParams {
  readonly fx: FxState;
  readonly rng: RandomSource;
  /** 出してよいイベント種別（選んだ道。省略時はすべて） */
  readonly types?: readonly string[];
  /** 出さないイベント種別（この階層で通ってきた道。省略時はなし） */
  readonly exceptType?: string | null;
}

/**
 * イベントを選択（chainOnlyイベントと使用済みIDを除外）。
 * チェインイベントは明示的なチェインフラグでのみトリガーされる。
 * クロスランイベントは metaCond のチェックが必要。
 * chainBoost: チェイン結果を持つイベントの重みを倍にする。
 */
export const pickEvent = ({ fx, rng, types, exceptType, ...params }: PickEventParams): GameEvent | null => {
  const pool = eligibleEvents(params).filter(e => (!types || types.includes(e.tp)) && e.tp !== exceptType);
  if (pool.length === 0) return null;
  // 重み付けプールを構築
  const weighted: GameEvent[] = [];
  for (const e of pool) {
    weighted.push(e);
    // chainBoost: チェイン開始イベントの重みを倍にする
    if (fx?.chainBoost) {
      const hasChain = e.ch?.some(c => c.o?.some(o => o.fl?.startsWith("chain:")));
      if (hasChain) weighted.push(e);
    }
  }
  return shuffleWith(weighted, rng)[0];
};

/** IDでチェインイベントを検索 */
export const findChainEvent = (events: GameEvent[], id: string): GameEvent | null => events.find(e => e.id === id) ?? null;
