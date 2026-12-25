/**
 * E2E の固定値を探す（ASHEN_RAMPART_E2E_FIXTURES=1 のときだけ走る）
 *
 * 反復7 画面の寸法の計画 Task 7 Step 6。手札が6枚（HAND_LIMIT に魔力炉が1枚超えて入る）に
 * なるシードを探し、E2E（screen-layout.spec.ts）が読む JSON に書く。
 *
 * デッキは札の**名前**をキーにし、その挿入順で配列を組む。E2E はこの順で ＋ を押し
 * （DeckBuilder は押した順に配列へ足す）、山札は配列の順を元にシャッフルするので、
 * 順が違うと同じシードでも手札が変わる。
 *
 * Task 12 Step 1 では、層3 で城下を引くシードと、層1・2 を勝ち進める
 * 配置の台本（tick・札の名前・セル）を探し、reach-castle-town.json に書く。
 *
 * 反復7 段階3（2026-12-06）で暫定ステージ（すべて PLAINS_MAP）を本番6ステージに置き換えたので、
 * 城下の id を castle-town にし、支援と高台つきの弩砲の3手のセルを層1 のマップの高台から決める
 * （平原の (1,3)・(2,3)・(3,3) は隘路・涸れ沢では高台ではない）。あわせて、層2・3 の4ステージ
 * それぞれへ層1・2 を素直な戦略で勝ち進める台本を探し、stage3-routes.json に書く
 * （stage3-photos.spec.ts が6ステージの開始直後を撮るため。段階3 計画 Task 7 Step 1）。
 *
 * 獲得を強化に作り直した計画（2026-12-05）Task 6 Step 3 で、城下の台本を強化の規則で作り直した。
 * 各層の後に**強化する札の名前**を記録し、層1 の後は必ず弩砲を強化する（upgrade.spec.ts が
 * 層2 の手札と盤面に「弩砲+」が出ることを確かめる）。層2 の後は火砲台を強化する
 * （名前の最も長い「火砲台+」で手札の札の高さを測るため）。台本の札の名前には「+」が付きうる。
 *
 * 反復8 Task 9: デッキを20枚（魔力炉は最大8枚・同名は3枚まで。構築で選べる札だけ）に組み直し、
 * 城の基本収入と新しい台本（stage-pool.ts）の下で固定値を作り直した。
 *
 * CI には常駐させない。実行するには:
 *   ASHEN_RAMPART_E2E_FIXTURES=1 npx jest src/features/ashen-rampart/application/simulation/e2e-fixtures.manual.test.ts -t "6枚"
 *   ASHEN_RAMPART_E2E_FIXTURES=1 npx jest src/features/ashen-rampart/application/simulation/e2e-fixtures.manual.test.ts -t "城下"
 *   ASHEN_RAMPART_E2E_FIXTURES=1 npx jest src/features/ashen-rampart/application/simulation/e2e-fixtures.manual.test.ts -t "6ステージ"
 */
import * as fs from 'fs';
import * as path from 'path';
import { CARD_IDS, getCardDefinition } from '../../domain/cards/card-pool';
import { validateDeck } from '../../domain/cards/deck-builder';
import { HAND_LIMIT } from '../../domain/cards/deck';
import type { CellPos, StageMap } from '../../domain/board/stage-map';
import type { CombatState } from '../../domain/combat/combat-state';
import { enemyReachCells } from '../../domain/combat/enemy-reach';
import {
  SIMULATION_MAX_TICKS, greedyExcept, greedyStrategy, type Strategy,
} from '../../domain/combat/run-simulation';
import { stepTick } from '../../domain/combat/step-tick';
import { placeableCells } from '../../domain/combat/placement';
import type { PlayerAction } from '../../domain/combat/player-actions';
import {
  chooseAcquisition, currentStage, type ExpeditionState,
} from '../../domain/expedition/expedition-state';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import { upgradedIdOf } from '../../domain/cards/card-upgrade';
import { advanceStage } from '../use-cases/advance-stage';
import { startExpedition, startStage } from '../use-cases/start-expedition';

const describeIfEnabled = process.env.ASHEN_RAMPART_E2E_FIXTURES === '1' ? describe : describe.skip;

/** 探すシードの範囲（計画 Task 7 Step 6） */
const SEED_FROM = 1;
const SEED_TO = 10_000;
/** 手札の枚数の最大（魔力炉は手札に魔力炉が無いとき上限を1枚超えて入る。deck.ts の drawOne） */
const SIX_CARDS = HAND_LIMIT + 1;
const REACTOR_ID = 'reactor';
/** 見つけた固定値を置く場所（リポジトリの e2e/ashen-rampart/fixtures） */
const FIXTURES_DIR = path.resolve(__dirname, '../../../../../e2e/ashen-rampart/fixtures');
/** 1シードの探索は早く終わるが、10,000 シードを回しきる場合に備えて長めにとる */
const SEARCH_TIMEOUT_MS = 30 * 60 * 1000;

/** 札の名前から id を引く。無ければ契約違反 */
const idOfName = (name: string): string => {
  const id = CARD_IDS.find((cardId) => getCardDefinition(cardId).name === name);
  if (id === undefined) throw new Error(`札の名前が見つかりません: ${name}`);
  return id;
};

/** 名前 → 枚数を、挿入順のまま id の配列にする（E2E が ＋ を押す順と同じ） */
const cardsOf = (deck: Readonly<Record<string, number>>): string[] =>
  Object.entries(deck).flatMap(([name, count]) => Array.from({ length: count }, () => idOfName(name)));

interface SixCardHit {
  seed: number;
  ticksToSixCards: number;
  hand: readonly string[];
}

/**
 * 層1 の戦闘を行動なしで進め、手札が6枚になった最初の時点を返す
 *
 * 開始手札（3枚）に魔力炉があるシードは対象外（6枚目が魔力炉にならない）。
 * 敗北や打ち切りが先に来たら undefined。
 */
const sixCardHitOf = (cards: readonly string[], seed: number): SixCardHit | undefined => {
  const expedition = startExpedition(cards, seed, createSeededRandom);
  const stage = currentStage(expedition);
  if (stage === undefined) throw new Error('層1 のステージがありません');
  const initial: CombatState = startStage(expedition, createSeededRandom);
  if (initial.deck.hand.includes(REACTOR_ID)) return undefined;
  let state = initial;
  while (state.outcome === 'playing' && state.tick < SIMULATION_MAX_TICKS) {
    state = stepTick(state, [], stage.map);
    if (state.deck.hand.length === SIX_CARDS) {
      return { seed, ticksToSixCards: state.tick - initial.tick, hand: state.deck.hand };
    }
  }
  return undefined;
};

/** 条件を満たす最初のシードを探す */
const findSixCardSeed = (
  cards: readonly string[],
  accepts: (hit: SixCardHit) => boolean
): SixCardHit | undefined => {
  for (let seed = SEED_FROM; seed <= SEED_TO; seed += 1) {
    const hit = sixCardHitOf(cards, seed);
    if (hit !== undefined && accepts(hit)) return hit;
  }
  return undefined;
};

/** E2E が読む JSON を書く。seed は E2E がシード欄に打つ文字列にする */
const writeFixture = (file: string, deck: Readonly<Record<string, number>>, hit: SixCardHit): void => {
  fs.mkdirSync(FIXTURES_DIR, { recursive: true });
  const body = {
    deck,
    seed: String(hit.seed),
    ticksToSixCards: hit.ticksToSixCards,
    // 確かめ用（E2E は読まない）。6枚になった時点の手札の名前
    handAtSixCards: hit.hand.map((id) => getCardDefinition(id).name),
  };
  fs.writeFileSync(path.join(FIXTURES_DIR, file), `${JSON.stringify(body, null, 2)}\n`, 'utf8');
};

/** デッキが構築規則を満たすことを確かめる（満たさなければ止めて報告する。計画の止まる分岐） */
const expectValidDeck = (cards: readonly string[]): void => {
  expect(validateDeck(cards).errors).toEqual([]);
};

/** 城下（層3。6種の敵が出る。計画 Task 12。段階3 で暫定の prov-t3-a から本番の castle-town へ） */
const CASTLE_TOWN_STAGE_ID = 'castle-town';
/** 台本で勝ち進める層の数（層1・2。層3 は開始直後を測るだけで勝たなくてよい） */
const SCRIPTED_STAGE_COUNT = 2;
const BALLISTA_ID = 'ballista';
const BEACON_ID = 'beacon';
const FORGE_ID = 'forge';
const CANNON_TOWER_ID = 'cannon-tower';
/**
 * 各層の後に強化する札（基の id）。添字 = 層 - 1
 *
 * 層1 の後の弩砲は計画の決まり（E2E が「弩砲+」を確かめる）。層2 の後の火砲台は、
 * 手札で名前が最も長くなる「火砲台+」で札の高さを測るため（upgrade.spec.ts）。
 * 3択に無いシードは使わない（断ると E2E が押すボタンが無いので、必ず強化する）
 */
const UPGRADE_PLAN: readonly string[] = [BALLISTA_ID, CANNON_TOWER_ID];

/** 台本の1手。tick はステージの開始からの相対。E2E はこの tick まで時計を進めてから札とセルを押す */
interface ScriptAction {
  tick: number;
  cardName: string;
  cell: CellPos;
}

interface StageScript {
  actions: ScriptAction[];
  /** 勝った後の獲得3択で強化する札の**基の**名前（E2E は「<名前>を強化」を押す） */
  upgradeCardName: string;
}

const samePos = (a: CellPos, b: CellPos): boolean => a.x === b.x && a.y === b.y;
const nameOf = (cardId: string): string => getCardDefinition(cardId).name;

type SupportTrio = ReadonlyArray<{ cardId: string; cell: CellPos }>;

const isOnLane = (map: StageMap, pos: CellPos): boolean =>
  map.lanes.some((lane) => lane.some((cell) => samePos(cell, pos)));
const isInside = (map: StageMap, pos: CellPos): boolean =>
  pos.x >= 0 && pos.x < map.width && pos.y >= 0 && pos.y < map.height;

/**
 * 支援と高台つきの弩砲を置く3手（計画 Task 12 Step 1 の3）
 *
 * 能力表示の最長（支援2つ・高台・敵の射程内のチップ）を測るための形。
 * 鍛冶場・篝火を先に置くのは、弩砲を置いた瞬間から支援が効いた表示にするため。
 *
 * セルはマップの高台から決める: 左右の隣がどちらも盤面の中で道の外になる最初の高台に弩砲、
 * 右に鍛冶場・左に篝火（平原では (2,3)・(3,3)・(1,3) で、段階3 より前の固定値と同じ）。
 * 段階3 の層1 では、隘路は (2,2)・(3,2)・(1,2)、涸れ沢は (5,3)・(6,3)・(4,3)。
 * 作れないマップは undefined（そのシードは素直な戦略だけで試す）。
 */
const supportTrioOf = (map: StageMap): SupportTrio | undefined => {
  const isFree = (pos: CellPos): boolean =>
    isInside(map, pos) && !isOnLane(map, pos) && !(map.highGround ?? []).some((cell) => samePos(cell, pos));
  const high = (map.highGround ?? []).find(
    (cell) => isFree({ x: cell.x - 1, y: cell.y }) && isFree({ x: cell.x + 1, y: cell.y })
  );
  if (high === undefined) return undefined;
  return [
    { cardId: FORGE_ID, cell: { x: high.x + 1, y: high.y } },
    { cardId: BEACON_ID, cell: { x: high.x - 1, y: high.y } },
    { cardId: BALLISTA_ID, cell: high },
  ];
};

/**
 * 素直な戦略に、支援と高台つきの弩砲の3手を割り込ませる戦略（層1 用）
 *
 * 3手の札が手札にあり、マナが足りて、そのセルに置けるなら先に置く。
 * それ以外は素直な戦略に任せるが、3手のセルと、まだ置いていない篝火・鍛冶場は使わせない
 * （素直な戦略が別の場所に置くと、支援の形が作れなくなる）。
 * 3手のセルはそのマップの高台から決める（supportTrioOf）。作れないマップでは素直な戦略のまま。
 */
const supportTrioStrategy: Strategy = (state, map) => {
  const trio = supportTrioOf(map);
  if (trio === undefined) return greedyStrategy(state, map);
  const pending = trio.filter(({ cell }) => !state.units.some((unit) => samePos(unit.pos, cell)));
  for (const { cardId, cell } of pending) {
    const handIndex = state.deck.hand.indexOf(cardId);
    if (handIndex < 0) continue;
    const card = getCardDefinition(cardId);
    if (card.cost > state.mana) continue;
    if (!placeableCells(state, card, map).some((pos) => samePos(pos, cell))) continue;
    return [{ kind: 'play-card', handIndex, pos: cell }];
  }
  return greedyExcept(
    (card, pos) =>
      !pending.some(({ cell }) => samePos(cell, pos)) &&
      !pending.some(({ cardId }) => cardId === card.id && cardId !== BALLISTA_ID)
  )(state, map);
};

/**
 * 戦略でランを回し、操作を台本として記録する
 *
 * ブラウザの台本の再生は「札を押してセルを押す」だけなので、それ以外の操作
 * （捨てる・燠火の点火・徴発）や、セルの無い札が出たら再生できない。そのときは undefined。
 */
const recordScript = (initial: CombatState, strategy: Strategy, map: StageMap): ScriptAction[] | undefined => {
  let state = initial;
  const actions: ScriptAction[] = [];
  while (state.outcome === 'playing' && state.tick < SIMULATION_MAX_TICKS) {
    const planned = strategy(state, map);
    for (const action of planned) {
      if (action.kind !== 'play-card' || action.pos === undefined) return undefined;
      const cardId = state.deck.hand[action.handIndex];
      if (cardId === undefined) return undefined;
      actions.push({ tick: state.tick - initial.tick, cardName: nameOf(cardId), cell: action.pos });
    }
    state = stepTick(state, planned, map);
  }
  return actions;
};

interface ReplayResult {
  final: CombatState;
  /** 実際に置けた札の数（台本の手数と一致しなければ、どこかの手が拒否された） */
  played: number;
  /** 台本の最後の手が反映された直後の状態（E2E が能力表示を開く時点） */
  afterLastAction: CombatState | undefined;
}

/**
 * 台本のうち、その tick（ステージの開始から）の手を、ブラウザと同じ形で操作にする
 *
 * ブラウザは手札の中で名前が一致する最初の札を押す（同じ札なら何枚目でも同じ）ので、
 * ここも手札の添字ではなく名前で引く。
 */
const plannedActionsAt = (
  state: CombatState,
  relative: number,
  actions: readonly ScriptAction[]
): PlayerAction[] =>
  actions
    .filter((action) => action.tick === relative)
    .flatMap((action) => {
      const handIndex = state.deck.hand.findIndex((cardId) => nameOf(cardId) === action.cardName);
      return handIndex < 0 ? [] : [{ kind: 'play-card' as const, handIndex, pos: action.cell }];
    });

/**
 * 台本をブラウザと同じ形で再生する
 *
 * ブラウザは手札の中で名前が一致する最初の札を押す（同じ札なら何枚目でも同じ）ので、
 * ここも手札の添字ではなく名前で引く。
 */
const replayScript = (initial: CombatState, actions: readonly ScriptAction[], map: StageMap): ReplayResult => {
  let state = initial;
  let played = 0;
  let afterLastAction: CombatState | undefined;
  const lastTick = actions.length > 0 ? actions[actions.length - 1]!.tick : undefined;
  while (state.outcome === 'playing' && state.tick < SIMULATION_MAX_TICKS) {
    const relative = state.tick - initial.tick;
    state = stepTick(state, plannedActionsAt(state, relative, actions), map);
    played += state.events.filter((event) => event.kind === 'played').length;
    if (relative === lastTick) afterLastAction = state;
  }
  return { final: state, played, afterLastAction };
};

/** 高台の弩砲で、篝火と鍛冶場の両方が隣（8近傍。unit-stats の支援の判定と同じ）にあるもののセル */
const supportedHighGroundBallistaOf = (state: CombatState, map: StageMap): CellPos | undefined => {
  const isNextTo = (a: CellPos, b: CellPos): boolean =>
    !samePos(a, b) && Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1;
  const hasNeighbor = (pos: CellPos, cardId: string): boolean =>
    state.units.some((unit) => unit.cardId === cardId && isNextTo(unit.pos, pos));
  return state.units.find(
    (unit) =>
      unit.cardId === BALLISTA_ID &&
      (map.highGround ?? []).some((cell) => samePos(cell, unit.pos)) &&
      hasNeighbor(unit.pos, BEACON_ID) &&
      hasNeighbor(unit.pos, FORGE_ID)
  )?.pos;
};

interface CastleTownHit {
  seed: number;
  stages: StageScript[];
  inspectCell: CellPos;
  /**
   * 層2 の開始からの tick で、盤面に弩砲+ があり、手札にも弩砲+ がある時点（この tick と次の tick の
   * 両方で成り立ち、この tick に台本の手は無い）。E2E はこの tick より前の手をすべて置き、
   * この tick ＋1 まで時計を進めて確かめ・撮影する
   */
  upgradedBallistaTick: number;
  /** 層3 を何もせずに進めたとき、手札に火砲台+ が来る tick（層3 の開始から） */
  upgradedCannonInHandTick: number;
  /** 能力表示に「敵の射程内」のチップが加わるか（計画 Task 12 Step 1 の (Task 4b)） */
  isInspectCellInReach: boolean;
  tier1Strategy: 'greedy' | 'support-trio';
  stageIds: string[];
}

/**
 * 台本を再生し、盤面と手札の両方に弩砲+ がある時点（ステージの開始からの tick）T を返す
 *
 * replayScript と同じく、手は名前で引く。T は「その tick の手を反映した後の状態」で数える。
 * E2E は「T より前の手をすべて置き、T まで進め、さらに1 tick 進める」（six-card-hand の
 * ticksToSixCards + 1 と同じく、ブラウザと台本の tick が1つずれても同じ画面になるための余裕）。
 * そのため、T と T+1 の両方で条件が成り立ち、T に台本の手が無い最初の T を選ぶ。
 */
const upgradedBallistaTickOf = (
  initial: CombatState,
  actions: readonly ScriptAction[],
  map: StageMap
): number | undefined => {
  const upgraded = upgradedIdOf(BALLISTA_ID);
  const holds = (state: CombatState): boolean =>
    state.outcome === 'playing' &&
    state.units.some((unit) => unit.cardId === upgraded) &&
    state.deck.hand.includes(upgraded);
  let state = initial;
  let previousHeld: number | undefined;
  while (state.outcome === 'playing' && state.tick < SIMULATION_MAX_TICKS) {
    state = stepTick(state, plannedActionsAt(state, state.tick - initial.tick, actions), map);
    const relative = state.tick - initial.tick;
    if (!holds(state)) {
      previousHeld = undefined;
      continue;
    }
    if (previousHeld !== undefined) return previousHeld;
    if (!actions.some((action) => action.tick === relative)) previousHeld = relative;
  }
  return undefined;
};

/** 何もせずに進めて、手札にその札が来る tick（ステージの開始から）。先に決着したら undefined */
const idleTicksUntilInHand = (initial: CombatState, cardId: string, map: StageMap): number | undefined => {
  let state = initial;
  while (state.outcome === 'playing' && state.tick < SIMULATION_MAX_TICKS) {
    if (state.deck.hand.includes(cardId)) return state.tick - initial.tick;
    state = stepTick(state, [], map);
  }
  return undefined;
};

/**
 * そのシードで、層3 が城下になり、層1・2 を台本で勝ち進められるかを調べる
 *
 * 層1 は tier1Strategy で、層2 は素直な戦略で戦う。各層の後は UPGRADE_PLAN の札を強化する
 * （3択に無ければそのシードは使わない）。層2 の台本では弩砲+ を盤面と手札の両方に持つ時点が、
 * 層3 では何もせずに火砲台+ が手札に来る時点が要る（upgrade.spec.ts・upgrade-photos.spec.ts）。
 */
const castleTownHitOf = (
  cards: readonly string[],
  seed: number,
  tier1: { name: CastleTownHit['tier1Strategy']; strategy: Strategy }
): CastleTownHit | undefined => {
  let exp: ExpeditionState = startExpedition(cards, seed, createSeededRandom);
  if (exp.stages[2]?.id !== CASTLE_TOWN_STAGE_ID) return undefined;
  const stages: StageScript[] = [];
  let inspect: { cell: CellPos; isInReach: boolean } | undefined;
  let upgradedBallistaTick: number | undefined;
  for (let index = 0; index < SCRIPTED_STAGE_COUNT; index += 1) {
    const stage = currentStage(exp);
    if (stage === undefined) return undefined;
    const initial = startStage(exp, createSeededRandom);
    const actions = recordScript(initial, index === 0 ? tier1.strategy : greedyStrategy, stage.map);
    if (actions === undefined) return undefined;
    const replay = replayScript(initial, actions, stage.map);
    if (replay.final.outcome !== 'won' || replay.played !== actions.length) return undefined;
    if (index === 0) {
      const cell = replay.afterLastAction && supportedHighGroundBallistaOf(replay.afterLastAction, stage.map);
      if (cell === undefined) return undefined;
      const isInReach = enemyReachCells(stage.map, stage.waves).some((pos) => samePos(pos, cell));
      inspect = { cell, isInReach };
    } else {
      upgradedBallistaTick = upgradedBallistaTickOf(initial, actions, stage.map);
      if (upgradedBallistaTick === undefined) return undefined;
    }
    exp = advanceStage(exp, { won: true, lifeLeft: replay.final.life }, createSeededRandom);
    if (exp.phase !== 'offer') return undefined;
    const upgrade = UPGRADE_PLAN[index];
    if (upgrade === undefined || !exp.offer.includes(upgrade)) return undefined;
    exp = chooseAcquisition(exp, upgrade);
    stages.push({ actions, upgradeCardName: nameOf(upgrade) });
  }
  const tier3 = currentStage(exp);
  if (tier3?.id !== CASTLE_TOWN_STAGE_ID || inspect === undefined || upgradedBallistaTick === undefined) {
    return undefined;
  }
  const upgradedCannonInHandTick = idleTicksUntilInHand(
    startStage(exp, createSeededRandom),
    upgradedIdOf(CANNON_TOWER_ID),
    tier3.map
  );
  if (upgradedCannonInHandTick === undefined) return undefined;
  return {
    seed,
    stages,
    inspectCell: inspect.cell,
    isInspectCellInReach: inspect.isInReach,
    upgradedBallistaTick,
    upgradedCannonInHandTick,
    tier1Strategy: tier1.name,
    stageIds: exp.stages.map((stage) => stage.id),
  };
};

/** 城下へ到達するシードと台本を探す。素直な戦略で支援の形ができなければ、3手を割り込ませて試す */
const findCastleTownHit = (cards: readonly string[]): CastleTownHit | undefined => {
  for (let seed = SEED_FROM; seed <= SEED_TO; seed += 1) {
    const hit =
      castleTownHitOf(cards, seed, { name: 'greedy', strategy: greedyStrategy }) ??
      castleTownHitOf(cards, seed, { name: 'support-trio', strategy: supportTrioStrategy });
    if (hit !== undefined) return hit;
  }
  return undefined;
};

/** 6ステージの撮影で、層2・3 の各ステージへ勝ち進める遠征のデッキ（素直な戦略で層1・2 を勝つ） */
const ROUTE_DECK: Readonly<Record<string, number>> = {
  魔力炉: 5, 石壁: 3, 弩砲: 3, 火砲台: 3, 弓兵: 3, 棘罠: 3,
};

/** 層2・3 の撮影の対象（id と層）。層1 の2本はシード（1 → 涸れ沢・4 → 隘路）で直接引く */
const ROUTE_TARGETS: ReadonlyArray<{ stageId: string; tier: number }> = [
  { stageId: 'quarry', tier: 2 },
  { stageId: 'raven-valley', tier: 2 },
  { stageId: 'castle-town', tier: 3 },
  { stageId: 'ash-hill', tier: 3 },
];

interface RouteHit {
  seed: number;
  /** 対象の層より前の各層の台本と、勝った後に強化する札（3択の先頭） */
  stages: StageScript[];
  stageIds: string[];
}

/**
 * そのシードで、層 tier が対象のステージになり、それより前の層を素直な戦略の台本で勝ち進められるかを調べる
 *
 * 勝った後の3択は先頭の札を強化する（撮影はステージの開始直後だけを見るので、どれを強化してもよい。
 * 断ると E2E が押すボタンが変わるので、必ず強化する）。台本は castleTownHitOf と同じく、
 * 記録した操作をブラウザと同じ形で再生し直して勝つことと、全手が置けたことを確かめる。
 */
const routeHitOf = (cards: readonly string[], seed: number, target: { stageId: string; tier: number }): RouteHit | undefined => {
  let exp: ExpeditionState = startExpedition(cards, seed, createSeededRandom);
  if (exp.stages[target.tier - 1]?.id !== target.stageId) return undefined;
  const stages: StageScript[] = [];
  for (let index = 0; index < target.tier - 1; index += 1) {
    const stage = currentStage(exp);
    if (stage === undefined) return undefined;
    const initial = startStage(exp, createSeededRandom);
    const actions = recordScript(initial, greedyStrategy, stage.map);
    if (actions === undefined) return undefined;
    const replay = replayScript(initial, actions, stage.map);
    if (replay.final.outcome !== 'won' || replay.played !== actions.length) return undefined;
    exp = advanceStage(exp, { won: true, lifeLeft: replay.final.life }, createSeededRandom);
    if (exp.phase !== 'offer') return undefined;
    const upgrade = exp.offer[0];
    if (upgrade === undefined) return undefined;
    exp = chooseAcquisition(exp, upgrade);
    stages.push({ actions, upgradeCardName: nameOf(upgrade) });
  }
  if (currentStage(exp)?.id !== target.stageId) return undefined;
  return { seed, stages, stageIds: exp.stages.map((stage) => stage.id) };
};

/** 対象のステージへ勝ち進める最初のシードを探す */
const findRouteHit = (cards: readonly string[], target: { stageId: string; tier: number }): RouteHit | undefined => {
  for (let seed = SEED_FROM; seed <= SEED_TO; seed += 1) {
    const hit = routeHitOf(cards, seed, target);
    if (hit !== undefined) return hit;
  }
  return undefined;
};

describeIfEnabled('E2E の固定値（画面の寸法の計画 Task 7 Step 6）', () => {
  it(
    '6枚の手札（簡略化しない側で最も広い徹甲弩を含む）のシードを探す',
    () => {
      const deck = { 弩砲: 3, 徹甲弩: 3, 火砲台: 3, 魔力炉: 5, 石壁: 3, 弓兵: 3 };
      const cards = cardsOf(deck);
      expectValidDeck(cards);

      const piercer = idOfName('徹甲弩');

      const hit = findSixCardSeed(cards, ({ hand }) => hand.includes(piercer));

      // 見つからなければ止めて報告する（計画の止まる分岐）
      expect(hit).toBeDefined();
      expect(hit!.hand).toContain(REACTOR_ID);
      writeFixture('six-card-hand.json', deck, hit!);
    },
    SEARCH_TIMEOUT_MS
  );

  it(
    '6枚 簡略化した側で最も広い業火と棘罠が両方ある手札のシードを探す',
    () => {
      const deck = { 業火: 3, 棘罠: 3, 徹甲弩: 3, 魔力炉: 5, 石壁: 3, 弩砲: 3 };
      const cards = cardsOf(deck);
      expectValidDeck(cards);
      const inferno = idOfName('業火');
      const spikes = idOfName('棘罠');

      const hit = findSixCardSeed(cards, ({ hand }) => hand.includes(inferno) && hand.includes(spikes));

      expect(hit).toBeDefined();
      expect(hit!.hand).toContain(REACTOR_ID);
      writeFixture('six-card-hand-compact.json', deck, hit!);
    },
    SEARCH_TIMEOUT_MS
  );
  it(
    '城下（層3 の castle-town）へ層1・2 を勝ち進め、層1 の後に弩砲・層2 の後に火砲台を強化する台本と、支援と高台つきの弩砲のセルを探す',
    () => {
      // 篝火・鍛冶場を含める（能力表示の最長を測るため。計画 Task 12 Step 1 の1）
      const deck = { 魔力炉: 5, 石壁: 3, 弩砲: 3, 篝火: 1, 鍛冶場: 1, 火砲台: 3, 弓兵: 3, 棘罠: 1 };
      const cards = cardsOf(deck);
      // 通らなければ止めて報告する（計画の止まる分岐）
      expectValidDeck(cards);

      const hit = findCastleTownHit(cards);

      // 見つからなければ止めて報告する（計画の止まる分岐）
      expect(hit).toBeDefined();
      // 入らなければ、射程内の経路外に置いた支援つきの塔も測る必要がある（計画 Task 12 Step 1 の (Task 4b)）。
      // そのときは止めて報告する
      expect(hit!.isInspectCellInReach).toBe(true);
      fs.mkdirSync(FIXTURES_DIR, { recursive: true });
      const body = {
        deck,
        seed: String(hit!.seed),
        stages: hit!.stages,
        inspectCell: hit!.inspectCell,
        upgradedBallistaTick: hit!.upgradedBallistaTick,
        upgradedCannonInHandTick: hit!.upgradedCannonInHandTick,
        // 確かめ用（E2E は読まない）
        stageIds: hit!.stageIds,
        tier1Strategy: hit!.tier1Strategy,
        isInspectCellInReach: hit!.isInspectCellInReach,
      };
      fs.writeFileSync(path.join(FIXTURES_DIR, 'reach-castle-town.json'), `${JSON.stringify(body, null, 2)}\n`, 'utf8');
    },
    SEARCH_TIMEOUT_MS
  );
  it(
    '6ステージの撮影: 層2・3 の各ステージへ、前の層を素直な戦略で勝ち進める台本を探す（段階3 計画 Task 7 Step 1）',
    () => {
      const cards = cardsOf(ROUTE_DECK);
      // 通らなければ止めて報告する（計画の止まる分岐）
      expectValidDeck(cards);

      const routes: Record<string, { seed: string; stages: StageScript[]; stageIds: string[] }> = {};
      for (const target of ROUTE_TARGETS) {
        const hit = findRouteHit(cards, target);
        // 見つからなければ止めて報告する（計画の止まる分岐。進められないステージは構築画面の予告で代える）
        expect({ stageId: target.stageId, found: hit !== undefined }).toEqual({ stageId: target.stageId, found: true });
        routes[target.stageId] = { seed: String(hit!.seed), stages: hit!.stages, stageIds: hit!.stageIds };
      }
      fs.mkdirSync(FIXTURES_DIR, { recursive: true });
      const body = { deck: ROUTE_DECK, routes };
      fs.writeFileSync(path.join(FIXTURES_DIR, 'stage3-routes.json'), `${JSON.stringify(body, null, 2)}\n`, 'utf8');
    },
    SEARCH_TIMEOUT_MS
  );
});
