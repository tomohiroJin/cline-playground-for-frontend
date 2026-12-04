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
 * Task 12 Step 1 では、層3 で城下（prov-t3-a）を引くシードと、層1・2 を勝ち進める
 * 配置の台本（tick・札の名前・セル）を探し、reach-castle-town.json に書く。
 *
 * CI には常駐させない。実行するには:
 *   ASHEN_RAMPART_E2E_FIXTURES=1 npx jest src/features/ashen-rampart/application/simulation/e2e-fixtures.manual.test.ts -t "6枚"
 *   ASHEN_RAMPART_E2E_FIXTURES=1 npx jest src/features/ashen-rampart/application/simulation/e2e-fixtures.manual.test.ts -t "城下"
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
import { placeableCells, stepTick, type PlayerAction } from '../../domain/combat/step-tick';
import {
  chooseAcquisition, currentStage, type ExpeditionState,
} from '../../domain/expedition/expedition-state';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import { advanceStage } from '../use-cases/advance-stage';
import { startExpedition, startStage } from '../use-cases/start-expedition';
import { demandAwareAcquire } from './expedition-simulation';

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

/** 城下（層3 の prov-t3-a。6種の敵が出る。計画 Task 12） */
const CASTLE_TOWN_STAGE_ID = 'prov-t3-a';
/** 台本で勝ち進める層の数（層1・2。層3 は開始直後を測るだけで勝たなくてよい） */
const SCRIPTED_STAGE_COUNT = 2;
const BALLISTA_ID = 'ballista';
const BEACON_ID = 'beacon';
const FORGE_ID = 'forge';

/** 台本の1手。tick はステージの開始からの相対。E2E はこの tick まで時計を進めてから札とセルを押す */
interface ScriptAction {
  tick: number;
  cardName: string;
  cell: CellPos;
}

interface StageScript {
  actions: ScriptAction[];
  /** 勝った後の獲得3択で選ぶ札の名前（E2E は「<名前> を加える」を押す） */
  offerCardName: string;
}

const samePos = (a: CellPos, b: CellPos): boolean => a.x === b.x && a.y === b.y;
const nameOf = (cardId: string): string => getCardDefinition(cardId).name;

/**
 * 支援と高台つきの弩砲を置く3手（計画 Task 12 Step 1 の3）
 *
 * 能力表示の最長（支援2つ・高台・敵の射程内のチップ）を測るための形。
 * 鍛冶場・篝火を先に置くのは、弩砲を置いた瞬間から支援が効いた表示にするため。
 */
const SUPPORT_TRIO: ReadonlyArray<{ cardId: string; cell: CellPos }> = [
  { cardId: FORGE_ID, cell: { x: 3, y: 3 } },
  { cardId: BEACON_ID, cell: { x: 1, y: 3 } },
  { cardId: BALLISTA_ID, cell: { x: 2, y: 3 } },
];

/**
 * 素直な戦略に、支援と高台つきの弩砲の3手を割り込ませる戦略（層1 用）
 *
 * 3手の札が手札にあり、マナが足りて、そのセルに置けるなら先に置く。
 * それ以外は素直な戦略に任せるが、3手のセルと、まだ置いていない篝火・鍛冶場は使わせない
 * （素直な戦略が別の場所に置くと、支援の形が作れなくなる）。
 */
const supportTrioStrategy: Strategy = (state, map) => {
  const pending = SUPPORT_TRIO.filter(({ cell }) => !state.units.some((unit) => samePos(unit.pos, cell)));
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
    const hand = state.deck.hand;
    const planned: PlayerAction[] = actions
      .filter((action) => action.tick === relative)
      .flatMap((action) => {
        const handIndex = hand.findIndex((cardId) => nameOf(cardId) === action.cardName);
        return handIndex < 0 ? [] : [{ kind: 'play-card' as const, handIndex, pos: action.cell }];
      });
    state = stepTick(state, planned, map);
    played += state.events.filter((event) => event.kind === 'played').length;
    if (relative === lastTick) afterLastAction = state;
  }
  return { final: state, played, afterLastAction };
};

/** 高台の弩砲で、篝火と鍛冶場の両方が隣（8近傍。step-tick の支援の判定と同じ）にあるもののセル */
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
  /** 能力表示に「敵の射程内」のチップが加わるか（計画 Task 12 Step 1 の (Task 4b)） */
  isInspectCellInReach: boolean;
  tier1Strategy: 'greedy' | 'support-trio';
  stageIds: string[];
}

/**
 * そのシードで、層3 が城下になり、層1・2 を台本で勝ち進められるかを調べる
 *
 * 層1 は tier1Strategy で、層2 は素直な戦略で戦う。獲得は次の層の要求軸に合う札を選ぶ
 * （expedition-simulation の demandAwareAcquire。断ると E2E が押すボタンが無いので必ず選ぶ）。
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
    }
    exp = advanceStage(exp, { won: true, lifeLeft: replay.final.life }, createSeededRandom);
    if (exp.phase !== 'offer') return undefined;
    const picked = demandAwareAcquire(exp.offer, currentStage(exp)?.demands ?? [], exp.deckCards);
    if (picked === undefined) return undefined;
    exp = chooseAcquisition(exp, picked);
    stages.push({ actions, offerCardName: nameOf(picked) });
  }
  if (currentStage(exp)?.id !== CASTLE_TOWN_STAGE_ID || inspect === undefined) return undefined;
  return {
    seed,
    stages,
    inspectCell: inspect.cell,
    isInspectCellInReach: inspect.isInReach,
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

describeIfEnabled('E2E の固定値（画面の寸法の計画 Task 7 Step 6）', () => {
  it(
    '6枚の手札（簡略化しない側で最も広い徹甲弩を含む）のシードを探す',
    () => {
      const deck = { 弩砲: 3, 徹甲弩: 3, 火砲台: 3, 魔力炉: 3 };
      const cards = cardsOf(deck);
      expectValidDeck(cards);

      const hit = findSixCardSeed(cards, () => true);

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
      const deck = { 業火: 3, 棘罠: 3, 徹甲弩: 3, 魔力炉: 3 };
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
    '城下（層3 の prov-t3-a）へ層1・2 を勝ち進める台本と、支援と高台つきの弩砲のセルを探す',
    () => {
      // 篝火・鍛冶場を含める（能力表示の最長を測るため。計画 Task 12 Step 1 の1）
      const deck = { 魔力炉: 3, 石壁: 3, 弩砲: 3, 篝火: 1, 鍛冶場: 1, 火砲台: 1 };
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
        // 確かめ用（E2E は読まない）
        stageIds: hit!.stageIds,
        tier1Strategy: hit!.tier1Strategy,
        isInspectCellInReach: hit!.isInspectCellInReach,
      };
      fs.writeFileSync(path.join(FIXTURES_DIR, 'reach-castle-town.json'), `${JSON.stringify(body, null, 2)}\n`, 'utf8');
    },
    SEARCH_TIMEOUT_MS
  );
});
