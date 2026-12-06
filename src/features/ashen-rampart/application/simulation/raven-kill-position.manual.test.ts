/**
 * 段階4 の持ち越し「鴉の撃破位置の対抗仮説」の測定
 * （親設計書 2026-09-23-ashen-rampart-iteration7-design.md §6.4・段階4 設計書 2026-12-06 §5。
 *  元の対抗仮説は反復5 判定記録 §4.5、閉じ方の決定は反復6 設計書 §8.5）
 *
 * 反復5 の実プレイで、鴉の撃破位置の平均（0＝入口・1＝砦）が反復4 の baseline（0.354〜0.776）を
 * 3ランとも下回った（0.301・0.234・0.220）。これに対する2つの説明:
 *   - 上達（人間が前方で迎え撃てるようになった）
 *   - **較正で鴉の間隔を 10→18 に緩めたこと自体が波を弱め、撃破位置を入口寄りにした**（対抗仮説）
 * 反復6 §8.5 の決定どおり、凍結した `PLAINS_WAVES` の鴉の間隔だけを 10 と 18 にして
 * 同じ打ち手・同じシードで回し、撃破位置の平均がどれだけ動くかを実測する。
 *
 * **撃破位置の定義**は反復3 §9.1 項目5・`presentation/run-summary.ts` の `applyDefeatEvent` と同じ:
 * 鴉が `defeat` になった tick の `progress ÷ (所属レーンのセル数 − 1)`。
 * application 層から presentation を読まないため、同じ計算をここで書く。
 *
 * 決まっていなかったものは段階4 設計書 §2 に揃えた: 打ち手 `greedyStrategy`、
 * プリセット swift と heavy（2つを合算しない値も出す）、ライフ 12・強化なし、
 * 山札は `createDeck(cards, createSeededRandom(seed))`。シードは調整帯 1451〜1650（確認帯は使わない）。
 *
 * **これは測定であって合否判定ではない。** テストの表明は「JSON を書き出したこと」に限る。
 *
 * CI には常駐させない。環境変数が無ければ skip される。実行方法:
 *   ASHEN_RAMPART_RAVEN_KILL=1 npx jest raven-kill-position --silent=false
 * 出力先は既定で docs/superpowers/specs/2026-12-06-ashen-rampart-iteration7-stage4-raven-kill.json
 * （`ASHEN_RAMPART_RAVEN_KILL_OUT` で変えられる）。
 */
import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { laneOf, PLAINS_MAP } from '../../domain/board/stage-map';
import { PRESET_DECKS } from '../../domain/cards/card-pool';
import { createDeck } from '../../domain/cards/deck';
import { createCombatState, LIFE_INITIAL, type CombatState, type RunOutcome } from '../../domain/combat/combat-state';
import { greedyStrategy, SIMULATION_MAX_TICKS } from '../../domain/combat/run-simulation';
import { stepTick } from '../../domain/combat/step-tick';
import { PLAINS_WAVES, type WaveDefinition } from '../../domain/combat/waves';
import { createSeededRandom } from '../../infrastructure/random/seeded-random';

const isEnabled = process.env.ASHEN_RAMPART_RAVEN_KILL === '1';

const TEST_TIMEOUT_MS = 60 * 60 * 1000;
const RAVEN_ENEMY_ID = 'raven';
/** 反復4 の値（較正前）と反復5 以降の値（較正後） */
const INTERVALS = [10, 18] as const;
const DECK_IDS = ['swift', 'heavy'] as const;
/** 調整帯（段階4 設計書 §2）。確認帯 1651〜1850 は使わない */
const SEED_FROM = 1451;
const SEED_TO = 1650;

const DEFAULT_OUT = path.resolve(
  __dirname,
  '../../../../../docs/superpowers/specs/2026-12-06-ashen-rampart-iteration7-stage4-raven-kill.json'
);

/** 凍結した `PLAINS_WAVES` の写しを作り、鴉のエントリの間隔だけを差し替える（製品の台本は変えない） */
const withRavenInterval = (interval: number): readonly WaveDefinition[] =>
  PLAINS_WAVES.map((w) => ({
    startTick: w.startTick,
    entries: w.entries.map((e) => (e.enemyId === RAVEN_ENEMY_ID ? { ...e, spawnIntervalTicks: interval } : { ...e })),
  }));

interface RavenRunRow {
  seed: number;
  outcome: RunOutcome;
  ticks: number;
  lifeLeft: number;
  /** 撃破された鴉それぞれの撃破位置（0〜1） */
  killProgress: number[];
  ravenLeaks: number;
  /** 撃破位置の平均（撃破0なら null） */
  meanKillProgress: number | null;
}

/** その tick の `defeat` のうち鴉のものの撃破位置（run-summary の `applyDefeatEvent` と同じ計算） */
const ravenKillsAt = (state: CombatState): number[] =>
  state.events.flatMap((ev) => {
    if (ev.kind !== 'defeat') return [];
    const enemy = state.enemies.find((e) => e.id === ev.enemyId);
    if (!enemy || enemy.enemyId !== RAVEN_ENEMY_ID) return [];
    const goal = laneOf(PLAINS_MAP, enemy.laneIndex).length - 1;
    return goal > 0 ? [enemy.progress / goal] : [];
  });

const ravenLeaksAt = (state: CombatState): number =>
  state.events.filter(
    (ev) => ev.kind === 'leak' && state.enemies.find((e) => e.id === ev.enemyId)?.enemyId === RAVEN_ENEMY_ID
  ).length;

const mean = (xs: readonly number[]): number | null =>
  xs.length === 0 ? null : xs.reduce((s, x) => s + x, 0) / xs.length;

const median = (xs: readonly number[]): number | null => {
  if (xs.length === 0) return null;
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const round = (x: number | null, digits = 4): number | null =>
  x === null ? null : Math.round(x * 10 ** digits) / 10 ** digits;

const runOnce = (cards: readonly string[], waves: readonly WaveDefinition[], seed: number): RavenRunRow => {
  const random = createSeededRandom(seed);
  let state = createCombatState(createDeck(cards, () => random.random()), waves, LIFE_INITIAL);
  const killProgress: number[] = [];
  let ravenLeaks = 0;
  while (state.outcome === 'playing' && state.tick < SIMULATION_MAX_TICKS) {
    state = stepTick(state, greedyStrategy(state, PLAINS_MAP), PLAINS_MAP);
    killProgress.push(...ravenKillsAt(state));
    ravenLeaks += ravenLeaksAt(state);
  }
  return {
    seed,
    outcome: state.outcome,
    ticks: state.tick,
    lifeLeft: state.life,
    killProgress: killProgress.map((p) => round(p) ?? 0),
    ravenLeaks,
    meanKillProgress: round(mean(killProgress)),
  };
};

/** 1つの腕（デッキ×間隔、またはその合算）の要約 */
const summarize = (rows: readonly RavenRunRow[]) => {
  const pooled = rows.flatMap((r) => r.killProgress);
  const perRun = rows.flatMap((r) => (r.meanKillProgress === null ? [] : [r.meanKillProgress]));
  return {
    runs: rows.length,
    wins: rows.filter((r) => r.outcome === 'won').length,
    truncated: rows.filter((r) => r.outcome === 'playing').length,
    runsMeetingRavens: runsMeetingRavens(rows),
    ravenKills: pooled.length,
    ravenLeaks: rows.reduce((s, r) => s + r.ravenLeaks, 0),
    killsPerRunMean: round(pooled.length / rows.length, 3),
    /** 撃破された鴉すべてを1つに並べた平均・中央値 */
    pooledKillProgressMean: round(mean(pooled)),
    pooledKillProgressMedian: round(median(pooled)),
    /** ランごとの平均（反復4・5 の判定記録と同じ単位）の平均・中央値・最小・最大。撃破0のランは除く */
    runsWithKills: perRun.length,
    perRunMeanOfMeans: round(mean(perRun)),
    perRunMedianOfMeans: round(median(perRun)),
    perRunMin: perRun.length === 0 ? null : Math.min(...perRun),
    perRunMax: perRun.length === 0 ? null : Math.max(...perRun),
  };
};

type ArmKey = 'swift' | 'heavy' | 'combined';
type ArmSummary = ReturnType<typeof summarize>;

const diff = (a: number | null, b: number | null): number | null => (a === null || b === null ? null : round(b - a));

/**
 * 同じシード（同じ山札の並び）どうしの対の差（18 − 10）。両方の腕で鴉を1体以上倒したランだけ。
 * 鴉は tick 820 より前には出ないので、そこまでの展開は2つの腕で同一（選別は処置の前に起きる）。
 * 標準誤差は差の標準偏差 ÷ √n（正規近似。参考値）
 */
const pairedDiff = (a: readonly RavenRunRow[], b: readonly RavenRunRow[]) => {
  const diffs = a.flatMap((ra, i) => {
    const ma = ra.meanKillProgress;
    const mb = b[i].meanKillProgress;
    return ma === null || mb === null ? [] : [mb - ma];
  });
  const m = mean(diffs);
  if (m === null || diffs.length < 2) return { n: diffs.length, meanDiff: round(m), se: null };
  const variance = diffs.reduce((s, x) => s + (x - m) ** 2, 0) / (diffs.length - 1);
  return { n: diffs.length, meanDiff: round(m), se: round(Math.sqrt(variance / diffs.length)) };
};

/** 鴉と1体でも出会ったラン（撃破か漏れが1件以上）の数 */
const runsMeetingRavens = (rows: readonly RavenRunRow[]): number =>
  rows.filter((r) => r.killProgress.length > 0 || r.ravenLeaks > 0).length;

const gitOutput =(args: readonly string[]): string => execFileSync('git', [...args], { encoding: 'utf8' }).trim();

(isEnabled ? describe : describe.skip)('段階4 の持ち越し: 鴉の撃破位置の対抗仮説（間隔 10 と 18）', () => {
  it('2つの間隔の撃破位置を JSON に書き出す', () => {
    const seeds = Array.from({ length: SEED_TO - SEED_FROM + 1 }, (_unused, i) => SEED_FROM + i);
    const raw: Record<string, Record<string, RavenRunRow[]>> = {};
    for (const interval of INTERVALS) {
      const waves = withRavenInterval(interval);
      raw[String(interval)] = {};
      for (const deckId of DECK_IDS) {
        const deck = PRESET_DECKS[deckId];
        if (!deck) throw new Error(`プリセットが無い: ${deckId}`);
        raw[String(interval)][deckId] = seeds.map((seed) => runOnce(deck.cards, waves, seed));
      }
    }

    const byArm: Record<string, Record<ArmKey, ArmSummary>> = Object.fromEntries(
      INTERVALS.map((interval) => {
        const arm = raw[String(interval)];
        return [
          String(interval),
          { swift: summarize(arm.swift), heavy: summarize(arm.heavy), combined: summarize(DECK_IDS.flatMap((d) => arm[d])) },
        ];
      })
    );
    const rowsOf = (interval: number, key: ArmKey): RavenRunRow[] =>
      key === 'combined' ? DECK_IDS.flatMap((d) => raw[String(interval)][d]) : raw[String(interval)][key];
    const deltaOf = (key: ArmKey) => {
      const a = byArm['10'][key];
      const b = byArm['18'][key];
      return {
        pooledKillProgressMean: diff(a.pooledKillProgressMean, b.pooledKillProgressMean),
        pooledKillProgressMedian: diff(a.pooledKillProgressMedian, b.pooledKillProgressMedian),
        perRunMeanOfMeans: diff(a.perRunMeanOfMeans, b.perRunMeanOfMeans),
        pairedPerRun: pairedDiff(rowsOf(10, key), rowsOf(18, key)),
      };
    };

    const output = {
      purpose: '鴉の撃破位置の対抗仮説（反復5 §4.5・反復6 §8.5・反復7 §6.4）。鴉の間隔 10 と 18 で撃破位置を比べる',
      definition: '鴉が defeat になった tick の progress ÷ (所属レーンのセル数 − 1)。0＝入口・1＝砦（run-summary の applyDefeatEvent と同じ）。砦に届いた tick に漏れより先に倒されると 1 をわずかに超える',
      conditions: {
        waves: '凍結した PLAINS_WAVES の写し。鴉のエントリの spawnIntervalTicks だけを差し替え（ほかは較正後の反復5 の値のまま）',
        map: 'PLAINS_MAP',
        strategy: 'greedyStrategy',
        decks: DECK_IDS,
        life: LIFE_INITIAL,
        upgrades: 'なし',
        deckOrder: 'createDeck(cards, createSeededRandom(seed))。同じシードなら2つの間隔で同じ並び',
        seeds: `${SEED_FROM}-${SEED_TO}（調整帯。確認帯は使わない）`,
        maxTicks: SIMULATION_MAX_TICKS,
      },
      commit: gitOutput(['rev-parse', 'HEAD']),
      workingTreeClean: gitOutput(['status', '--porcelain']) === '',
      reference: {
        iteration4Baseline: '人間・間隔10・ランごとの平均 0.354〜0.776（3ラン）',
        iteration5Runs: '人間・間隔18・ランごとの平均 0.301 / 0.234 / 0.220',
      },
      summary: byArm,
      delta18minus10: { swift: deltaOf('swift'), heavy: deltaOf('heavy'), combined: deltaOf('combined') },
      raw,
    };
    const outPath = path.resolve(process.env.ASHEN_RAMPART_RAVEN_KILL_OUT ?? DEFAULT_OUT);
    fs.writeFileSync(outPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
    // 生の値は大きいので要約だけ出す
    console.log(JSON.stringify({ summary: byArm, delta18minus10: output.delta18minus10 }, null, 2));
    expect(fs.existsSync(outPath)).toBe(true);
  }, TEST_TIMEOUT_MS);
});
