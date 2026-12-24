/**
 * 迷宮の残響 - イベント処理ユーティリティ
 *
 * LabyrinthEchoGame.tsx §5 から抽出。
 * イベント選択・選択肢処理・バリデーション等の純粋関数群。
 *
 * ドメイン層の関数に委譲済み。ローカルの重複ロジックは削除。
 */
import { invariant } from '../domain/contracts/invariants';
import { shuffle } from '../../../shared/utils/math-utils';
import { evalCondCompat } from '../domain/events/condition';
import { applyModifiers, applyChangesToPlayer, computeDrain, classifyImpact } from '../domain/services/combat-service';
import type { Player } from '../domain/models/player';
import type { DifficultyDef } from '../domain/models/difficulty';
import type { CSSProperties } from 'react';
import { shuffleWith } from '../domain/events/random';
import type { RandomSource } from '../domain/events/random';
import type { FxState } from '../domain/models/unlock';
import type { MetaState } from '../domain/models/meta-state';
import type { EventTypeDef } from '../domain/constants/event-type-defs';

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

/** ビネット視覚効果をプレイヤーのHPから計算 */
export const computeVignette = (player: Player | null): CSSProperties => {
  if (!player) return {};
  const hr = player.hp / player.maxHp, mr = player.mn / player.maxMn;
  const spread = hr < 0.5 ? Math.round((1 - hr) * 200) : 0;
  return {
    boxShadow: spread > 0 ? `inset 0 0 ${spread}px ${Math.round(spread * 0.4)}px rgba(${hr < 0.25 ? "180,0,0" : "60,0,0"},${(0.6 - hr).toFixed(2)})` : "none",
    filter: mr < 0.3 ? `blur(${Math.round((0.3 - mr) * 3)}px) saturate(${(mr * 3).toFixed(1)})` : "none",
  };
};

/**
 * チェインフラグをパース。
 * @returns チェインイベントID or null
 */
export const parseChainFlag = (flag: string | undefined | null): string | null => {
  if (!flag) return null;
  if (flag.startsWith("chain:")) return flag.slice(6);
  return null;
};

/** processChoice の入力パラメータ */
export interface ProcessChoiceParams {
  readonly event: GameEvent;
  readonly choiceIdx: number;
  readonly player: Player;
  readonly fx: FxState;
  readonly diff: DifficultyDef | null;
}

/**
 * プレイヤーの選択を処理 — 純粋計算、副作用なし。
 * @pre event と player が non-null、0 <= choiceIdx < event.ch.length
 * @post UI コールバックに必要な全派生データを返す
 */
export const processChoice = ({ event, choiceIdx, player, fx, diff }: ProcessChoiceParams) => {
  invariant(event && player, "processChoice", "event and player required");
  invariant(choiceIdx >= 0 && choiceIdx < event.ch.length, "processChoice", `invalid index ${choiceIdx}`);
  const choice  = event.ch[choiceIdx];
  const outcome = resolveOutcome(choice, player, fx);
  const mods    = applyModifiers(outcome, fx, diff, player.statuses);
  const chainId = parseChainFlag(outcome.fl ?? null);
  let playerFlag: string | null = chainId ? null : (outcome.fl ?? null);
  if (fx.curseImmune && playerFlag === "add:呪い") playerFlag = null;
  const updated  = applyChangesToPlayer(player, mods, playerFlag);
  const { player: drained, drain } = computeDrain(updated, fx, diff);
  const impact   = classifyImpact(mods.hp, mods.mn);
  return { choice, outcome, mods, chainId, playerFlag, drained, drain, impact };
};

/** ロード時にイベントデータをバリデーション（フェイルファスト DbC） */
export const validateEvents = (events: GameEvent[], EVENT_TYPE: Record<string, EventTypeDef>): GameEvent[] => {
  for (const e of events) {
    invariant(e.id, "validateEvents", "Event missing id");
    invariant(Array.isArray(e.fl) && e.fl.length > 0, "validateEvents", `${e.id}: floors must be non-empty array`);
    invariant(EVENT_TYPE[e.tp], "validateEvents", `${e.id}: unknown type "${e.tp}"`);
    invariant(Array.isArray(e.ch) && e.ch.length > 0, "validateEvents", `${e.id}: choices required`);
    for (const ch of e.ch) {
      invariant(ch.t, "validateEvents", `${e.id}: choice missing text`);
      invariant(Array.isArray(ch.o) && ch.o.length > 0, "validateEvents", `${e.id}: "${ch.t}" must have outcomes`);
    }
  }
  return events;
};

/** pickEvent の入力パラメータ */
export interface PickEventParams {
  readonly events: GameEvent[];
  readonly floor: number;
  readonly usedIds: string[];
  readonly meta: MetaState;
  readonly fx: FxState;
  readonly rng?: RandomSource;
  /** 残響圧（minPressure ゲート用、既定0） */
  readonly pressure?: number;
}

/**
 * イベントを選択（chainOnlyイベントと使用済みIDを除外）。
 * チェインイベントは明示的なチェインフラグでのみトリガーされる。
 * クロスランイベントは metaCond のチェックが必要。
 * chainBoost: チェイン結果を持つイベントの重みを倍にする。
 */
export const pickEvent = ({ events, floor, usedIds, meta, fx, rng, pressure = 0 }: PickEventParams): GameEvent | null => {
  const pool = events.filter(e =>
    e.fl.includes(floor) && !usedIds.includes(e.id) && !e.chainOnly
    && (!e.metaCond || e.metaCond(meta))
    && (!e.minPressure || pressure >= e.minPressure)
  );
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
  // 乱数ソースが指定されていればそれを使い、なければ旧来のshuffleを使用
  if (rng) return shuffleWith(weighted, rng)[0];
  return shuffle(weighted)[0];
};

/** IDでチェインイベントを検索 */
export const findChainEvent = (events: GameEvent[], id: string): GameEvent | null => events.find(e => e.id === id) ?? null;
