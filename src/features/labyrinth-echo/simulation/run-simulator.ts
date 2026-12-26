/**
 * 迷宮の残響 - ヘッドレス・ランシミュレータ
 *
 * 純粋関数（pickEvent/processChoice）と正準の domain `checkSecondLife` を合成し、
 * 1ラン分の探索を決定論的に再現する。バランス契約テスト用。
 * base sim は secondLife 無効（fx.secondLife=false）のため checkSecondLife は発動せず無影響。
 * フロア/ボス進行ロジックは use-game-actions の useProceed/resolveBossRetry を
 * 純粋関数として再構成したもの（フックは副作用込みで流用不可）。CFG を直接参照し
 * 進行ルールの定数乖離を防ぐ。
 */
import { pickEvent, processChoice, findChainEvent } from '../domain/events/event-utils';
import type { GameEvent } from '../domain/events/event-utils';
import { checkSecondLife } from '../domain/services/combat-service';
import { determineEnding } from '../domain/services/ending-service';
import { createNewPlayer } from '../domain/services/unlock-service';
import { createMetaState } from '../domain/models/meta-state';
import { applyPressureToDifficulty, dullUnlocks, rollDamageSwing } from '../domain/services/pressure-service';
import { offerPaths, enterPath } from '../domain/services/path-service';
import type { PathDef, PathId } from '../domain/constants/path-defs';
import { mergeLegacyIntoFx } from '../domain/services/legacy-service';
import { CFG } from '../domain/constants/config';
import { RUN_CAUSE } from './run-cause';
import type { RunCause } from './run-cause';
import type { Player } from '../domain/models/player';
import type { DifficultyDef } from '../domain/models/difficulty';
import type { FxState } from '../domain/models/unlock';
import type { RandomSource } from '../domain/events/random';
import type { MetaState } from '../domain/models/meta-state';
import type { EchoLegacy } from '../domain/models/echo';
import type { LogEntry } from '../domain/models/game-state';

/** 1ランの結果 */
export interface RunResult {
  readonly survived: boolean;
  readonly floorReached: number;
  readonly endingId: string | null;
  /** ラン終了原因（RUN_CAUSE のいずれか） */
  readonly cause: RunCause;
  /** 消化したイベント数 */
  readonly events: number;
  /** 探索中に「読み解いた」断片 id 群（キャリアシミュレーション用） */
  readonly fragmentsRead: readonly string[];
  /** 脱出を決めたイベントと選択肢（死亡時は null） */
  readonly exit: { readonly eventId: string; readonly choiceIdx: number } | null;
}

/** 選択方針 */
export interface RunPolicy {
  choose(event: GameEvent, player: Player, fx: FxState, diff: DifficultyDef, rng: RandomSource): number;
  /** 階層の入口で道を選ぶ（省略時は一様に選ぶ） */
  choosePath?(paths: readonly PathDef[], player: Player, rng: RandomSource, floor: number): PathDef;
}

// ポリシー実体は policies.ts に集約（type-only 依存のため循環参照にならない）
export { carefulPolicy, randomPolicy, lorePolicy, balancedPolicy } from './policies';

/** シミュレータ専用の固定メタ（初回相当: echoDepth0 / 履歴なし） */
const SIM_META: MetaState = createMetaState();

/** 合成ログ要素（determineEnding は log.length のみ参照するため内容はゼロで足りる） */
const SYNTHETIC_LOG_ENTRY: LogEntry = { fl: 0, step: 0, ch: '', hp: 0, mn: 0, inf: 0 };

/** ボス再戦の進行判定（resolveBossRetry の純粋版） */
const resolveBossStep = (
  usedIds: readonly string[],
  floor: number,
  events: readonly GameEvent[],
  fx: FxState,
  rng: RandomSource,
  pressure: number,
  meta: MetaState,
  exceptType: PathId | null,
): { event: GameEvent } | { gameover: true } => {
  const boss = events.find(e => e.id === CFG.BOSS_EVENT_ID);
  if (boss && !usedIds.includes(CFG.BOSS_EVENT_ID)) return { event: boss };

  const bossCount = usedIds.filter(id => id === CFG.BOSS_EVENT_ID).length;
  const lastBossIdx = usedIds.lastIndexOf(CFG.BOSS_EVENT_ID);
  const postBoss = usedIds.length - lastBossIdx - 1;

  if (bossCount < CFG.MAX_BOSS_RETRIES && postBoss < 2) {
    const ev = pickEvent({ events, floor, usedIds, meta, fx, rng, pressure, exceptType });
    if (ev) return { event: ev };
  }
  if (bossCount < CFG.MAX_BOSS_RETRIES && boss) return { event: boss };
  return { gameover: true };
};

/** 1ランを決定論的に実行する */
export const simulateRun = (params: {
  difficulty: DifficultyDef;
  fx: FxState;
  rng: RandomSource;
  policy: RunPolicy;
  events: readonly GameEvent[];
  /** 残響圧（既定0: 圧なし） */
  pressure?: number;
  /** メタ状態（既定: 初回相当の SIM_META） */
  meta?: MetaState;
  /** 残響継承（既定null: 継承なし） */
  legacy?: EchoLegacy | null;
}): RunResult => {
  const { difficulty: baseDifficulty, fx: baseFx, rng, policy, events, pressure = 0, meta = SIM_META, legacy = null } = params;
  // 残響継承を基礎 fx にマージ（legacy=null のとき baseFx をそのまま使用）
  const fx = mergeLegacyIntoFx(dullUnlocks(baseFx, pressure), legacy);
  // 残響圧を難易度に適用（pressure=0 のとき baseDifficulty そのまま）
  const difficulty = applyPressureToDifficulty(baseDifficulty, pressure);
  // 初期プレイヤー（本番と同じ createNewPlayer を流用＝DRY・定数乖離なし）
  let player: Player = createNewPlayer(difficulty, fx);
  let floor = 1;
  let step = 0;
  let usedIds: string[] = [];
  let usedSecondLife = false;
  let eventsConsumed = 0;
  const fragmentsRead: string[] = [];


  /** この階層で選んだ道（残りの場面には同じ種別を出さない） */
  let chosenPath: PathId | null = null;

  /** 階層の入口で道を選び、最初のイベントを引く（本番の enterFloor と同じ） */
  const enterFloor = (): GameEvent | null => {
    const paths = offerPaths({ events, floor, usedIds, meta, pressure, rng });
    // 道の種別を持たない合成イベントだけのプール（テスト用）では、道を選ばずに引く
    if (paths.length === 0) return pickEvent({ events, floor, usedIds, meta, fx, rng, pressure });
    const path = policy.choosePath?.(paths, player, rng, floor) ?? paths[Math.floor(rng.random() * paths.length)];
    chosenPath = path.id;
    player = enterPath(player, path);
    return pickEvent({ events, floor, usedIds, meta, fx, rng, pressure, types: path.types });
  };

  let event = enterFloor();

  const fail = (cause: RunCause): RunResult =>
    ({ survived: false, floorReached: floor, endingId: null, cause, events: eventsConsumed, fragmentsRead, exit: null });

  while (event) {
    const choiceIdx = policy.choose(event, player, fx, difficulty, rng);
    const res = processChoice({ event, choiceIdx, player, fx, diff: difficulty, damageSwing: rollDamageSwing(pressure, rng) });
    eventsConsumed++;

    // 探索中に読み解いた断片を記録（fl:"frag:<id>"）
    if (res.outcome.fl?.startsWith('frag:')) fragmentsRead.push(res.outcome.fl.slice('frag:'.length));

    const sl = checkSecondLife(res.drained, fx, usedSecondLife);
    player = sl.player;
    if (sl.activated) usedSecondLife = true;

    if (res.outcome.fl === 'escape') {
      // determineEnding は log.length のみ参照する（veteran 判定）。本番のログ件数 ≒ 消化イベント数
      // なので、消化数長の合成ログを渡して log ベース END（歴戦の探索者）も sim で評価可能にする。
      const syntheticLog: LogEntry[] = Array.from({ length: eventsConsumed }, () => SYNTHETIC_LOG_ENTRY);
      const endingId = determineEnding(player, syntheticLog, difficulty).id;
      return { survived: true, floorReached: floor, endingId, cause: RUN_CAUSE.ESCAPE, events: eventsConsumed, fragmentsRead, exit: { eventId: event.id, choiceIdx } };
    }
    if (player.hp <= 0 || player.mn <= 0) {
      return fail(player.hp <= 0 ? RUN_CAUSE.HP_DEPLETED : RUN_CAUSE.MN_DEPLETED);
    }

    // チェイン優先（step を進めるが floor は進めない: useProceed と同じ）
    if (res.chainId) {
      const ce = findChainEvent([...events], res.chainId);
      if (ce) {
        usedIds = [...usedIds, event.id];
        step = step + 1;
        event = ce;
        continue;
      }
    }

    const nextStep = step + 1;
    const isShort = res.outcome.fl === 'shortcut';
    const nextFloor = isShort
      ? Math.min(floor + 2, CFG.MAX_FLOOR)
      : (nextStep >= CFG.EVENTS_PER_FLOOR ? floor + 1 : floor);

    // 本番の CHANGE_FLOOR・ADVANCE_STEP と同じく、終えたイベントは階層をまたいでも使用済みにする
    usedIds = [...usedIds, event.id];
    if (nextFloor > floor && nextFloor <= CFG.MAX_FLOOR) {
      floor = nextFloor; step = 0;
      event = enterFloor();
      continue;
    }
    if (nextFloor > CFG.MAX_FLOOR) {
      const r = resolveBossStep(usedIds, floor, events, fx, rng, pressure, meta, chosenPath);
      if ('gameover' in r) return fail(RUN_CAUSE.MN_DEPLETED);
      step = nextStep; event = r.event;
      continue;
    }
    step = nextStep;
    event = pickEvent({ events, floor, usedIds, meta, fx, rng, pressure, exceptType: chosenPath });
  }
  // プール枯渇 = 探索続行不能
  return fail(RUN_CAUSE.MN_DEPLETED);
};
