/**
 * 反復7 の実プレイ3遠征の生ログから、事前登録した判定項目の値を集計する
 *
 * 定義: 親 `2026-09-23-ashen-rampart-iteration7-design.md` §2（項目1〜9）、
 * 反復6 `2026-09-04-ashen-rampart-iteration6-design.md` §7.3（項目3 は §7.3.3）、
 * 項目5・6 の閾値と集計規則は `2026-12-06-ashen-rampart-iteration7-stage4-design.md` §7 の末尾。
 *
 * **これは集計であって判定記録ではない。** 値・計算の中身・事前登録の予測・予測どおりか
 * （機械的に決まるものだけ）を JSON に書き出す。主観の項目8 は入れない。
 * **定義が2通りに読めるところは片方に決めず、両方の値を出す**（`readings`）。
 *
 * 生ログは読むだけで書き換えない。CI には常駐させない。実行方法:
 *   ASHEN_RAMPART_JUDGMENT=1 npx jest iteration7-judgment --silent=false
 */
import * as fs from 'fs';
import * as path from 'path';
import { PRESET_DECKS } from '../../domain/cards/card-pool';
import { greedyStrategy, simulateRunCollecting } from '../../domain/combat/run-simulation';
import { STAGES } from '../../domain/expedition/stage-pool';
import type { StageDefinition } from '../../domain/expedition/stage-definition';
import type { ExpeditionState } from '../../domain/expedition/expedition-state';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';
import { startExpedition, startStage } from '../use-cases/start-expedition';

const isEnabled = process.env.ASHEN_RAMPART_JUDGMENT === '1';

const SPECS_DIR = path.resolve(__dirname, '../../../../../docs/superpowers/specs');
const LOG_FILES = [
  '2026-12-07-ashen-rampart-iteration7-playtest-log-1.json',
  '2026-12-07-ashen-rampart-iteration7-playtest-log-2.json',
] as const;
const CONFIRM_FILE = '2026-12-06-ashen-rampart-iteration7-stage4-confirm.json';
const OUTPUT_FILE = '2026-12-07-ashen-rampart-iteration7-judgment-values.json';

/** 項目2a の予測（以上） */
const ITEM2A_MIN = 0.9;
/** 項目5・6 の閾値（stage4 設計書 §7。下回れば予測どおり） */
const ITEM5_THRESHOLD = 0.32;
const ITEM6_THRESHOLD = 0.038;
/** 項目5・6: 3遠征のうちこの数以上で下回れば予測どおり */
const ITEM56_MIN_EXPEDITIONS = 2;
/** 項目7 の予測（以上）: 2/3 */
const ITEM7_MIN_NUMERATOR = 2;
const EXPEDITIONS_PLANNED = 3;
const TIERS = [1, 2, 3] as const;

// ---------------------------------------------------------------- ログの読み込み（unknown + 型ガード）

type Raw = Record<string, unknown>;

const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

const numOf = (e: Raw, key: string): number => {
  const v = e[key];
  if (typeof v !== 'number') throw new Error(`${String(e.kind)} の ${key} が数でない`);
  return v;
};

const strOf = (e: Raw, key: string): string => {
  const v = e[key];
  if (typeof v !== 'string') throw new Error(`${String(e.kind)} の ${key} が文字列でない`);
  return v;
};

const strsOf = (e: Raw, key: string): string[] => {
  const v = e[key];
  if (!Array.isArray(v) || !v.every((x): x is string => typeof x === 'string')) {
    throw new Error(`${String(e.kind)} の ${key} が文字列の配列でない`);
  }
  return v;
};

const optNumOf = (e: Raw, key: string): number | undefined => {
  const v = e[key];
  return typeof v === 'number' ? v : undefined;
};

const readJson = (file: string): unknown => JSON.parse(fs.readFileSync(path.join(SPECS_DIR, file), 'utf8'));

const readLogEvents = (file: string): Raw[] => {
  const doc = readJson(file);
  if (!isRaw(doc) || !Array.isArray(doc.events)) throw new Error(`${file} に events が無い`);
  return doc.events.filter(isRaw);
};

// ---------------------------------------------------------------- 遠征とステージへの組み分け

interface Placement {
  cardId: string;
  tick: number;
  mana: number;
  x: number | undefined;
  y: number | undefined;
}

interface StageLog {
  stageIndex: number;
  stageId: string;
  tier: number;
  life: number;
  deckCards: string[];
  runId: string;
  outcome: 'won' | 'lost';
  endTick: number;
  draws: string[];
  /** 引いた順（`card_drawn` と、あふれで墓地へ直行した `card_discarded_overflow`(origin=draw)） */
  drawOrder: string[];
  plays: Placement[];
  leakEvents: number;
  drawPileExhaustedTick: number | undefined;
  tally: Raw;
}

interface ExpeditionLog {
  expeditionId: string;
  file: string;
  seed: number;
  stageIds: string[];
  initialDeckCards: string[];
  stages: StageLog[];
  offers: Array<{ offerIndex: number; offered: string[] }>;
  upgrades: Array<{ offerIndex: number; cardId: string }>;
  ended: { outcome: string; stagesCleared: number; reachedTier3: boolean; life: number };
  enemyInspected: Raw[];
  inspectOpened: number;
  abandoned: boolean;
}

const runEventsOf = (events: readonly Raw[], runId: string): Raw[] =>
  events.filter((e) => e.runId === runId && e.kind !== 'run_started');

const buildStageLog = (events: readonly Raw[], stageStarted: Raw, runStarted: Raw): StageLog => {
  const runId = strOf(runStarted, 'runId');
  const runEvents = runEventsOf(events, runId);
  const ended = runEvents.find((e) => e.kind === 'run_ended');
  const tally = runEvents.find((e) => e.kind === 'run_tally');
  if (!ended || !tally) throw new Error(`ラン ${runId} に run_ended / run_tally が無い`);
  const exhausted = runEvents.find((e) => e.kind === 'draw_pile_exhausted');
  return {
    stageIndex: numOf(stageStarted, 'stageIndex'),
    stageId: strOf(stageStarted, 'stageId'),
    tier: numOf(stageStarted, 'tier'),
    life: numOf(stageStarted, 'life'),
    deckCards: strsOf(stageStarted, 'deckCards'),
    runId,
    outcome: strOf(ended, 'outcome') === 'won' ? 'won' : 'lost',
    endTick: numOf(ended, 'tick'),
    draws: runEvents.filter((e) => e.kind === 'card_drawn').map((e) => strOf(e, 'cardId')),
    drawOrder: runEvents
      .filter((e) => e.kind === 'card_drawn' || (e.kind === 'card_discarded_overflow' && e.origin === 'draw'))
      .map((e) => strOf(e, 'cardId')),
    plays: runEvents.filter((e) => e.kind === 'card_played').map((e) => ({
      cardId: strOf(e, 'cardId'), tick: numOf(e, 'tick'), mana: numOf(e, 'mana'), x: optNumOf(e, 'x'), y: optNumOf(e, 'y'),
    })),
    leakEvents: runEvents.filter((e) => e.kind === 'enemy_leaked').length,
    drawPileExhaustedTick: exhausted ? numOf(exhausted, 'tick') : undefined,
    tally,
  };
};

const buildExpeditionLog = (events: readonly Raw[], file: string, started: Raw): ExpeditionLog => {
  const expeditionId = strOf(started, 'expeditionId');
  const mine = events.filter((e) => e.expeditionId === expeditionId);
  const runStarts = mine.filter((e) => e.kind === 'run_started');
  const stages = mine.filter((e) => e.kind === 'stage_started').map((s) => {
    const run = runStarts.find((r) => r.stageIndex === s.stageIndex);
    if (!run) throw new Error(`${expeditionId} のステージ ${String(s.stageIndex)} に run_started が無い`);
    return buildStageLog(events, s, run);
  });
  const ended = mine.find((e) => e.kind === 'expedition_ended');
  if (!ended) throw new Error(`${expeditionId} に expedition_ended が無い（途中でやめた遠征）`);
  const runIds = new Set(stages.map((s) => s.runId));
  const inRuns = events.filter((e) => typeof e.runId === 'string' && runIds.has(e.runId));
  return {
    expeditionId,
    file,
    seed: numOf(started, 'seed'),
    stageIds: strsOf(started, 'stageIds'),
    initialDeckCards: strsOf(started, 'initialDeckCards'),
    stages: [...stages].sort((a, b) => a.stageIndex - b.stageIndex),
    offers: mine.filter((e) => e.kind === 'card_offered').map((e) => ({ offerIndex: numOf(e, 'offerIndex'), offered: strsOf(e, 'offered') })),
    upgrades: mine.filter((e) => e.kind === 'card_upgraded').map((e) => ({ offerIndex: numOf(e, 'offerIndex'), cardId: strOf(e, 'cardId') })),
    ended: {
      outcome: strOf(ended, 'outcome'),
      stagesCleared: numOf(ended, 'stagesCleared'),
      reachedTier3: ended.reachedTier3 === true,
      life: numOf(ended, 'life'),
    },
    enemyInspected: [...mine, ...inRuns].filter((e) => e.kind === 'enemy_inspected'),
    inspectOpened: inRuns.filter((e) => e.kind === 'inspect_opened').length,
    abandoned: mine.some((e) => e.kind === 'expedition_abandoned'),
  };
};

const loadExpeditions = (): ExpeditionLog[] =>
  LOG_FILES.flatMap((file) => {
    const events = readLogEvents(file);
    return events
      .filter((e) => e.kind === 'expedition_started')
      .map((started) => buildExpeditionLog(events, file, started));
  });

// ---------------------------------------------------------------- 小道具

const sortedCopy = (xs: readonly string[]): string[] => [...xs].sort();
const sameMultiset = (a: readonly string[], b: readonly string[]): boolean =>
  JSON.stringify(sortedCopy(a)) === JSON.stringify(sortedCopy(b));

const presetOf = (cards: readonly string[]): string | undefined =>
  Object.values(PRESET_DECKS).find((p) => sameMultiset(p.cards, cards))?.id;

const stageById = (id: string): StageDefinition => {
  const stage = STAGES.find((s) => s.id === id);
  if (!stage) throw new Error(`ステージが無い: ${id}`);
  return stage;
};

const cellKey = (x: number, y: number): string => `${x},${y}`;

const jaccard = (a: readonly string[], b: readonly string[]): number | null => {
  const sa = new Set(a);
  const sb = new Set(b);
  const union = new Set([...sa, ...sb]);
  if (union.size === 0) return null;
  const inter = [...sa].filter((k) => sb.has(k)).length;
  return inter / union.size;
};

/** 3つの中央値の読み（偶数個のときだけ分かれる） */
const medians = (values: readonly number[]) => {
  const s = [...values].sort((a, b) => a - b);
  const n = s.length;
  if (n === 0) return { average: null, lower: null, upper: null };
  const lo = s[Math.ceil(n / 2) - 1] ?? 0;
  const hi = s[Math.floor(n / 2)] ?? 0;
  return { average: (lo + hi) / 2, lower: lo, upper: hi };
};

const meanOf = (values: readonly number[]): number | null =>
  values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;

const nearestRank = (values: readonly number[], p: number): number | null => {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.ceil(p * s.length) - 1] ?? null;
};

// ---------------------------------------------------------------- アプリと同じ並びの再現（項目3 の J_greedy）

/** その遠征のそのステージ開始時の ExpeditionState（アプリの startExpedition から作り、添字・強化・ライフを合わせる） */
const expeditionAtStage = (exp: ExpeditionLog, stage: StageLog): ExpeditionState => {
  const base = startExpedition(exp.initialDeckCards, exp.seed, createSeededRandom);
  const acquired = exp.upgrades.filter((u) => u.offerIndex < stage.stageIndex).map((u) => u.cardId);
  return {
    ...base, stageIndex: stage.stageIndex, acquired, deckCards: stage.deckCards, life: stage.life, phase: 'stage',
  };
};

interface GreedyRun {
  outcome: string;
  ticks: number;
  cells: string[];
  plays: Array<{ cardId: string; x: number; y: number }>;
  /** 再現の検算: アプリの並びとログの引いた順が一致したか */
  reproduction: {
    stageIdsMatch: boolean;
    deckMultisetMatch: boolean;
    drawOrderMatchesLog: boolean;
    loggedDrawOrder: string[];
    reproducedDrawPilePrefix: string[];
    reproducedInitialHand: string[];
  };
}

const runGreedyFor = (exp: ExpeditionLog, stage: StageLog): GreedyRun => {
  const state = expeditionAtStage(exp, stage);
  const combat = startStage(state, createSeededRandom);
  const def = stageById(stage.stageId);
  const prefix = combat.deck.drawPile.slice(0, stage.drawOrder.length);
  const run = simulateRunCollecting(combat, greedyStrategy, def.map);
  const plays = run.eventLog.flatMap((e) =>
    e.kind === 'played' && e.pos ? [{ cardId: e.cardId, x: e.pos.x, y: e.pos.y }] : []
  );
  return {
    outcome: run.outcome,
    ticks: run.ticks,
    cells: [...new Set(plays.map((p) => cellKey(p.x, p.y)))].sort(),
    plays,
    reproduction: {
      stageIdsMatch: JSON.stringify(state.stages.map((s) => s.id)) === JSON.stringify(exp.stageIds),
      deckMultisetMatch: sameMultiset([...combat.deck.hand, ...combat.deck.drawPile], stage.deckCards),
      drawOrderMatchesLog: JSON.stringify(prefix) === JSON.stringify(stage.drawOrder),
      loggedDrawOrder: stage.drawOrder,
      reproducedDrawPilePrefix: prefix,
      reproducedInitialHand: [...combat.deck.hand],
    },
  };
};

const humanCells = (stage: StageLog): string[] =>
  [...new Set(stage.plays.flatMap((p) => (p.x !== undefined && p.y !== undefined ? [cellKey(p.x, p.y)] : [])))].sort();

// ---------------------------------------------------------------- 各項目

const expLabel = (exp: ExpeditionLog, i: number) => ({ expedition: i + 1, expeditionId: exp.expeditionId, seed: exp.seed });

/** 項目1（参考）: 遠征間で提示3枚組が完全一致した回数 */
const item1 = (exps: readonly ExpeditionLog[]) => {
  const all = exps.flatMap((exp, i) => exp.offers.map((o) => ({ expedition: i + 1, ...o })));
  const pairs = all.flatMap((a, i) => all.slice(i + 1).filter((b) => b.expedition !== a.expedition).map((b) => ({ a, b })));
  const count = (pred: (a: (typeof all)[number], b: (typeof all)[number]) => boolean) => pairs.filter(({ a, b }) => pred(a, b)).length;
  const ordered = (a: (typeof all)[number], b: (typeof all)[number]) => JSON.stringify(a.offered) === JSON.stringify(b.offered);
  const asSet = (a: (typeof all)[number], b: (typeof all)[number]) => sameMultiset(a.offered, b.offered);
  return {
    status: '参考（判定に使わない。親 §2 の 2026-12-05 の注記）',
    offers: all,
    readings: {
      anyOfferIndexOrdered: count(ordered),
      anyOfferIndexAsSet: count(asSet),
      sameOfferIndexOrdered: count((a, b) => a.offerIndex === b.offerIndex && ordered(a, b)),
      sameOfferIndexAsSet: count((a, b) => a.offerIndex === b.offerIndex && asSet(a, b)),
    },
    readingsNote: '「完全一致」を並び順まで一致とみるか集合としての一致とみるか、同じ回目（offerIndex）どうしだけ比べるかで4通り。すべて出した',
  };
};

/** 項目2a の1ステージ分 */
const item2aStageRow = (exp: ExpeditionLog, stage: StageLog) => {
  const upgradedBefore = exp.upgrades.filter((u) => u.offerIndex < stage.stageIndex).map((u) => u.cardId);
  const perCard = upgradedBefore.map((id) => ({ upgradedCard: `${id}+`, drawnCount: stage.draws.filter((d) => d === `${id}+`).length }));
  return {
    stageIndex: stage.stageIndex,
    stageId: stage.stageId,
    outcome: stage.outcome,
    endTick: stage.endTick,
    drawPileExhaustedTick: stage.drawPileExhaustedTick ?? null,
    endedBeforeDrawPileExhausted: stage.drawPileExhaustedTick === undefined,
    upgradedCards: perCard,
    anyUpgradedDrawn: perCard.some((c) => c.drawnCount > 0),
    /** 初期手札（card_drawn が無い）で来た分は定義に入らない。参考に、引かずに出した強化札を残す */
    upgradedPlayedWithoutDraw: stage.plays.filter((p) => p.cardId.endsWith('+')).map((p) => p.cardId)
      .filter((id, idx, arr) => arr.slice(0, idx + 1).filter((x) => x === id).length > stage.draws.filter((d) => d === id).length),
  };
};

const ratio2a = (rows: ReturnType<typeof item2aStageRow>[], keep: (r: ReturnType<typeof item2aStageRow>) => boolean) => {
  const kept = rows.filter(keep);
  const stageNum = kept.filter((r) => r.anyUpgradedDrawn).length;
  const cards = kept.flatMap((r) => r.upgradedCards);
  const cardNum = cards.filter((c) => c.drawnCount > 0).length;
  const stageValue = kept.length === 0 ? null : stageNum / kept.length;
  const cardValue = cards.length === 0 ? null : cardNum / cards.length;
  return {
    perStage: { numerator: stageNum, denominator: kept.length, value: stageValue, asPredicted: stageValue === null ? null : stageValue >= ITEM2A_MIN },
    perStageAndUpgradedCard: { numerator: cardNum, denominator: cards.length, value: cardValue, asPredicted: cardValue === null ? null : cardValue >= ITEM2A_MIN },
  };
};

/** 項目2a: 強化した札（+ 付き）の card_drawn が1回以上あったステージの数 ÷ 強化後のステージの数 */
const item2a = (exps: readonly ExpeditionLog[]) => {
  const rows = exps.flatMap((exp, i) =>
    exp.stages.filter((s) => exp.upgrades.some((u) => u.offerIndex < s.stageIndex))
      .map((s) => ({ ...expLabel(exp, i), ...item2aStageRow(exp, s) }))
  );
  return {
    definition: '強化した名前の札（+ 付き）の card_drawn が1回以上あったステージの数 ÷ 強化後のステージの数（敗北で早期終了したステージは分母から外す）',
    prediction: `${ITEM2A_MIN} 以上`,
    stages: rows,
    readings: {
      excludeAllLostStages: ratio2a(rows, (r) => r.outcome === 'won'),
      excludeLostStagesEndedBeforeDrawPileExhausted: ratio2a(rows, (r) => !(r.outcome === 'lost' && r.endedBeforeDrawPileExhausted)),
    },
    readingsNote:
      '(1) 「敗北で早期終了したステージ」を負けたステージ全部とみるか、山札が尽きる前に負けたステージだけとみるか' +
      '（反復6 §7.3 の理由は「山札を引き切る前に終わるため」）。' +
      '(2) 強化した札が2種あるステージを1ステージとして数えるか（perStage）、ステージ×強化札ごとに数えるか（perStageAndUpgradedCard）。' +
      '初期手札で来た強化札には card_drawn が無いので定義どおり数えない（upgradedPlayedWithoutDraw に参考として残す）',
  };
};

/** 項目3 の1ペア */
const item3Pair = (
  a: { exp: ExpeditionLog; idx: number; stage: StageLog },
  b: { exp: ExpeditionLog; idx: number; stage: StageLog }
) => {
  const side = (s: typeof a) => {
    const greedy = runGreedyFor(s.exp, s.stage);
    return {
      ...expLabel(s.exp, s.idx),
      stageIndex: s.stage.stageIndex,
      life: s.stage.life,
      deckCards: s.stage.deckCards,
      humanOutcome: s.stage.outcome,
      humanEndTick: s.stage.endTick,
      humanCells: humanCells(s.stage),
      humanPlays: s.stage.plays,
      greedy,
    };
  };
  const sa = side(a);
  const sb = side(b);
  const jHuman = jaccard(sa.humanCells, sb.humanCells);
  const jGreedy = jaccard(sa.greedy.cells, sb.greedy.cells);
  return {
    stageId: a.stage.stageId,
    tier: a.stage.tier,
    expeditions: [a.idx + 1, b.idx + 1],
    a: sa,
    b: sb,
    humanIntersection: sa.humanCells.filter((c) => sb.humanCells.includes(c)),
    humanUnion: [...new Set([...sa.humanCells, ...sb.humanCells])].sort(),
    greedyIntersection: sa.greedy.cells.filter((c) => sb.greedy.cells.includes(c)),
    greedyUnion: [...new Set([...sa.greedy.cells, ...sb.greedy.cells])].sort(),
    jHuman,
    jGreedy,
    humanBelowGreedy: jHuman !== null && jGreedy !== null && jHuman < jGreedy,
    includesLostStage: a.stage.outcome === 'lost' || b.stage.outcome === 'lost',
  };
};

const verdict3 = (pairs: ReturnType<typeof item3Pair>[]) => {
  const below = pairs.filter((p) => p.humanBelowGreedy).length;
  return {
    pairs: pairs.length,
    humanBelowGreedy: below,
    asPredicted: pairs.length === 0 ? null : below * 2 > pairs.length,
  };
};

/** 項目3: 再演ペアごとの J_human と J_greedy */
const item3 = (exps: readonly ExpeditionLog[]) => {
  const occurrences = exps.flatMap((exp, idx) => exp.stages.map((stage) => ({ exp, idx, stage })));
  const pairs = occurrences.flatMap((a, i) =>
    occurrences.slice(i + 1).filter((b) => b.stage.stageId === a.stage.stageId && b.idx !== a.idx).map((b) => item3Pair(a, b))
  );
  return {
    definition: '反復6 §7.3.3。配置セル集合＝card_played の (x,y)（重複除去・罠・魔力炉を含む）。J_greedy＝同じ stageId を、そのペアの実際の2つのデッキ（stage_started.deckCards）・その遠征の seed から startStage が作る並び・そのステージ開始時のライフで greedyStrategy に解かせた配置の Jaccard',
    prediction: 'J_human < J_greedy が成立ペアの過半',
    pairList: pairs,
    readings: {
      allPairsIncludingLostStages: verdict3(pairs),
      excludePairsWithLostStage: verdict3(pairs.filter((p) => !p.includesLostStage)),
    },
    readingsNote:
      '項目3 の定義には敗北ステージを外す規則が無い（項目2a・4 にはある）。定義どおりの全ペアと、敗北したステージを含むペアを外した読みの両方を出した。' +
      '同じ stageId が3遠征に出たら3組（2遠征ずつの全組み合わせ）を数える。3組は遠征を共有するので独立ではない',
  };
};

/** 項目4: 層ごとの lifeLostByLeak（溢れ由来を除く）。敗北ステージは除外 */
const item4 = (exps: readonly ExpeditionLog[]) => {
  const rows = exps.map((exp, i) => {
    const byTier = TIERS.map((tier) => {
      const s = exp.stages.find((st) => st.tier === tier);
      return s
        ? { tier, stageId: s.stageId, outcome: s.outcome, lifeLostToLeak: numOf(s.tally, 'lifeLostToLeak'), enemyLeakedEvents: s.leakEvents }
        : { tier, stageId: null, outcome: null, lifeLostToLeak: null, enemyLeakedEvents: null };
    });
    const allWon = byTier.every((t) => t.outcome === 'won');
    const v = byTier.map((t) => t.lifeLostToLeak ?? 0);
    const increasing = allWon && (v[0] ?? 0) < (v[1] ?? 0) && (v[1] ?? 0) < (v[2] ?? 0);
    return { ...expLabel(exp, i), reachedTier3: exp.ended.reachedTier3, allThreeTiersWon: allWon, byTier, strictlyIncreasing: allWon ? increasing : null };
  });
  const count = (pop: typeof rows) => {
    const ok = pop.filter((r) => r.strictlyIncreasing === true).length;
    return { numerator: ok, denominator: pop.length, asPredicted: pop.length === 0 ? null : ok * 2 > pop.length };
  };
  return {
    definition: '各ステージ決着時の lifeLostByLeak（run_tally.lifeLostToLeak＝漏れの件数。溢れ由来を除く）。敗北ステージは除外。層1 < 層2 < 層3 が3層到達遠征の過半',
    prediction: '層1 < 層2 < 層3 が、3層到達遠征の過半',
    expeditions: rows,
    readings: {
      denominatorAllThreeTiersWon: count(rows.filter((r) => r.allThreeTiersWon)),
      denominatorReachedTier3: count(rows.filter((r) => r.reachedTier3)),
    },
    readingsNote: '「3層到達遠征」を、層3 に到達した遠征（層3 で負けたら比較できず不成立として数える）とみるか、敗北ステージを除いたうえで3層とも値がある遠征とみるか',
  };
};

/** 項目5・6 のステージ値（tally とイベントからの再計算を突き合わせる） */
const item56StageValues = (stage: StageLog) => {
  const lastPlay = stage.plays[stage.plays.length - 1];
  const lastPlayTick = lastPlay?.tick ?? 0;
  const lastPlayMana = lastPlay?.mana ?? 0;
  const t = stage.tally;
  const consistent =
    numOf(t, 'lastPlayTick') === lastPlayTick && numOf(t, 'endTick') === stage.endTick && numOf(t, 'lastPlayMana') === lastPlayMana;
  if (!consistent) throw new Error(`${stage.runId}: run_tally とイベントの値が食い違う`);
  const income = numOf(t, 'manaIncomeTotal');
  const base = { stageId: stage.stageId, tier: stage.tier, outcome: stage.outcome };
  return {
    item5: { ...base, numerator: stage.endTick - lastPlayTick, denominator: stage.endTick, value: (stage.endTick - lastPlayTick) / stage.endTick },
    item6: income === 0 ? undefined : { ...base, numerator: lastPlayMana, denominator: income, value: lastPlayMana / income },
  };
};

type ConfirmRow = { outcome: string; ticks: number; lastPlayTick: number; lastPlayMana: number; manaIncomeTotal: number };

const isConfirmRow = (v: unknown): v is ConfirmRow =>
  isRaw(v) && typeof v.ticks === 'number' && typeof v.lastPlayTick === 'number' &&
  typeof v.lastPlayMana === 'number' && typeof v.manaIncomeTotal === 'number' && typeof v.outcome === 'string';

const loadConfirmRuns = (): Map<string, ConfirmRow[]> => {
  const doc = readJson(CONFIRM_FILE);
  if (!isRaw(doc) || !isRaw(doc.rawRuns)) throw new Error('確認帯の JSON に rawRuns が無い');
  return new Map(Object.entries(doc.rawRuns).map(([k, v]) => [k, Array.isArray(v) ? v.filter(isConfirmRow) : []]));
};

/** 素直な打ち手（確認帯・製品の腕）の参考値。§5.0 と同じ母集団規則（打ち切り除外・収入0 除外） */
const greedyReference = (confirm: Map<string, ConfirmRow[]>, deckId: string, stageId: string) => {
  const rows = (confirm.get(`${deckId}/stage/${stageId}/product`) ?? []).filter((r) => r.outcome !== 'playing');
  const v5 = rows.map((r) => (r.ticks - r.lastPlayTick) / r.ticks);
  const v6 = rows.filter((r) => r.manaIncomeTotal !== 0).map((r) => r.lastPlayMana / r.manaIncomeTotal);
  return {
    deckId, stageId, runs: rows.length,
    item5: { median: medians(v5).average, mean: meanOf(v5), percentile75: nearestRank(v5, 0.75) },
    item6: { median: medians(v6).average, mean: meanOf(v6), percentile75: nearestRank(v6, 0.75) },
  };
};

const below = (m: ReturnType<typeof medians>, threshold: number) => ({
  average: m.average === null ? null : m.average < threshold,
  lower: m.lower === null ? null : m.lower < threshold,
  upper: m.upper === null ? null : m.upper < threshold,
});

/** 項目5・6: 各遠征で遊んだステージの値の中央値が閾値を下回った遠征が 3 のうち 2 以上 */
const items5And6 = (exps: readonly ExpeditionLog[]) => {
  const confirm = loadConfirmRuns();
  const rows = exps.map((exp, i) => {
    const values = exp.stages.map(item56StageValues);
    const v5 = values.map((v) => v.item5);
    const v6 = values.flatMap((v) => (v.item6 ? [v.item6] : []));
    const preset = presetOf(exp.initialDeckCards);
    const refDecks = preset ? [preset] : Object.keys(PRESET_DECKS);
    const m5 = medians(v5.map((v) => v.value));
    const m6 = medians(v6.map((v) => v.value));
    return {
      ...expLabel(exp, i),
      deck: preset ?? 'custom',
      initialDeckCards: exp.initialDeckCards,
      item5: { stages: v5, median: m5, belowThreshold: below(m5, ITEM5_THRESHOLD) },
      item6: { stages: v6, excludedZeroIncome: values.length - v6.length, median: m6, belowThreshold: below(m6, ITEM6_THRESHOLD) },
      greedyReference: refDecks.flatMap((d) => exp.stages.map((s) => greedyReference(confirm, d, s.stageId))),
    };
  });
  const verdict = (key: 'item5' | 'item6', reading: 'average' | 'lower' | 'upper') => {
    const n = rows.filter((r) => r[key].belowThreshold[reading] === true).length;
    return { expeditionsBelow: n, of: rows.length, asPredicted: n >= ITEM56_MIN_EXPEDITIONS };
  };
  return {
    definition:
      '項目5＝(endTick − lastPlayTick) ÷ endTick、項目6＝最後の1手の残マナ（lastPlayMana）÷ 総マナ収入（manaIncomeTotal）。' +
      '各遠征で遊んだステージ（負けたステージを含む）の値の中央値を出し、3遠征のうち2以上で閾値を下回れば予測どおり（stage4 設計書 §7）',
    thresholds: { item5: ITEM5_THRESHOLD, item6: ITEM6_THRESHOLD },
    prediction: '3遠征のうち2遠征以上で、遠征ごとの中央値が閾値を下回る',
    expeditions: rows,
    readings: {
      item5: { medianAverageOfMiddleTwo: verdict('item5', 'average'), medianLower: verdict('item5', 'lower'), medianUpper: verdict('item5', 'upper') },
      item6: { medianAverageOfMiddleTwo: verdict('item6', 'average'), medianLower: verdict('item6', 'lower'), medianUpper: verdict('item6', 'upper') },
    },
    readingsNote:
      '遊んだステージが偶数（2本）の遠征では中央値が「中央2つの平均」「下側」「上側（nearest-rank の ceil(0.5n) は下側）」で分かれる。3通りを出した。' +
      '素直な打ち手の参考値は確認帯 1651〜1750 の製品の腕・ライフ12・強化なしのステージ単位のラン（同じプリセット。カスタムなら両プリセット）',
  };
};

/** 項目7: 層3 に到達した遠征数 ÷ 3 */
const item7 = (exps: readonly ExpeditionLog[]) => {
  const rows = exps.map((exp, i) => ({
    ...expLabel(exp, i),
    reachedTier3FromExpeditionEnded: exp.ended.reachedTier3,
    reachedTier3FromStageStarted: exp.stages.some((s) => s.tier === 3),
  }));
  const reached = rows.filter((r) => r.reachedTier3FromExpeditionEnded && r.reachedTier3FromStageStarted).length;
  return {
    prediction: '2/3 以上',
    expeditions: rows,
    numerator: reached,
    denominator: EXPEDITIONS_PLANNED,
    value: reached / EXPEDITIONS_PLANNED,
    asPredicted: reached >= ITEM7_MIN_NUMERATOR,
  };
};

/** 項目9（参考・失効）: ログに残る量だけ */
const item9 = (exps: readonly ExpeditionLog[]) => ({
  status: '失効（2026-09-29）。判定に使わない参考。(a) は主観の記録なのでここでは扱わない',
  expeditions: exps.map((exp, i) => ({
    ...expLabel(exp, i),
    enemyInspected: exp.enemyInspected.length,
    enemyInspectedLegend: exp.enemyInspected.filter((e) => e.source === 'legend').length,
    enemyInspectedCell: exp.enemyInspected.filter((e) => e.source === 'cell').length,
    inspectOpened: exp.inspectOpened,
  })),
});

// ---------------------------------------------------------------- 実行

(isEnabled ? describe : describe.skip)('反復7 の実プレイの判定項目の集計', () => {
  it('生ログから判定項目の値を JSON に書き出す', () => {
    const exps = loadExpeditions();
    expect(exps).toHaveLength(EXPEDITIONS_PLANNED);
    expect(exps.every((e) => !e.abandoned)).toBe(true);

    const i3 = item3(exps);
    const reproductionOk = i3.pairList.every((p) =>
      [p.a, p.b].every((s) => s.greedy.reproduction.stageIdsMatch && s.greedy.reproduction.deckMultisetMatch && s.greedy.reproduction.drawOrderMatchesLog)
    );

    const out = {
      source: {
        logs: LOG_FILES.map((f) => `docs/superpowers/specs/${f}`),
        confirm: `docs/superpowers/specs/${CONFIRM_FILE}`,
        definitions: [
          'docs/superpowers/specs/2026-09-23-ashen-rampart-iteration7-design.md §2',
          'docs/superpowers/specs/2026-09-04-ashen-rampart-iteration6-design.md §7.3（§7.3.3）',
          'docs/superpowers/specs/2026-12-06-ashen-rampart-iteration7-stage4-design.md §5.0・§7 の末尾',
        ],
        script: 'src/features/ashen-rampart/application/simulation/iteration7-judgment.manual.test.ts',
      },
      expeditionsCounted: exps.length,
      abandonedExcluded: 0,
      expeditions: exps.map((exp, i) => ({
        ...expLabel(exp, i),
        file: exp.file,
        deck: presetOf(exp.initialDeckCards) ?? 'custom',
        stageIds: exp.stageIds,
        played: exp.stages.map((s) => ({ stageIndex: s.stageIndex, stageId: s.stageId, tier: s.tier, life: s.life, outcome: s.outcome, endTick: s.endTick })),
        upgrades: exp.upgrades,
        ended: exp.ended,
      })),
      greedyReproductionAllMatched: reproductionOk,
      item1: item1(exps),
      item2a: item2a(exps),
      item3: i3,
      item4: item4(exps),
      items5And6: items5And6(exps),
      item7: item7(exps),
      item8: '主観。ここには入れない（stage4 設計書 §9 に原文）',
      item9: item9(exps),
    };

    const outPath = path.join(SPECS_DIR, OUTPUT_FILE);
    fs.writeFileSync(outPath, `${JSON.stringify(out, null, 2)}\n`, 'utf8');
    expect(reproductionOk).toBe(true);
  }, 120_000);
});
