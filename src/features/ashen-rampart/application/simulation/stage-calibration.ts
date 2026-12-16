/**
 * 灰燼の城壁 - ステージ単位の較正の実行（反復7 段階4・設計書 2026-12-06 §2 / §5.1）
 *
 * `C1`・`C3`・`C4`・`C5` はステージを**ライフ 12（`LIFE_INITIAL`）・強化なし**で単独に回す。
 * 山札は `createDeck(cards, seed の乱数)` で作るので、同じシードなら全ステージ・全腕で同じ並び
 * （共通乱数）になる。`C3` の2つの腕（製品の敵 / 装甲と回復を外した敵）は
 * `enemyOverrides` だけが違う対になる。
 *
 * **application 層に置く**（`expedition-simulation.ts` と同じ理由）。乱数源は
 * `SeededRandomFactory` で受け取り、infrastructure を直接 import しない。
 * presentation の `run-summary` には依存しない（集計の定義だけを揃える）。
 */
import type { SeededRandomFactory } from '../ports/random-port';
import { createDeck } from '../../domain/cards/deck';
import {
  createCombatState, LIFE_INITIAL, MANA_INITIAL, type CombatState, type RunOutcome, type TickEvent,
} from '../../domain/combat/combat-state';
import type { EnemyAbilityOverrides } from '../../domain/combat/enemies';
import { SIMULATION_MAX_TICKS, type Strategy } from '../../domain/combat/run-simulation';
import { stepTick } from '../../domain/combat/step-tick';
import type { StageDefinition } from '../../domain/expedition/stage-definition';

/**
 * `C3` の比べる相手: 盾衛から装甲を、癒し手から回復を取り除いた敵（設計書 §3 `C3`）
 *
 * HP・速さ・攻撃・射程・飛行・レーン・出現 tick は元と同じ（差し替えの型がそもそも能力しか持たない）。
 */
export const WITHOUT_ARMOR_AND_HEAL: EnemyAbilityOverrides = new Map([
  ['warden', {}],
  ['mender', {}],
]);

export interface StageCalibrationInput {
  stage: StageDefinition;
  cards: readonly string[];
  seed: number;
  strategy: Strategy;
  /** シードから乱数源を作る factory（application が infrastructure を直接読まないため） */
  randomFactory: SeededRandomFactory;
  /** 敵の能力の差し替え（`C3` の反実仮想）。省略は製品の敵 */
  enemyOverrides?: EnemyAbilityOverrides;
}

/** 毎 tick 足し込む集計（判定項目5・6 と `C4` の材料） */
export interface CalibrationTally {
  /** `stepTick` の後の状態で初めて山札（drawPile）が空になった tick。尽きなければ undefined */
  exhaustedTick: number | undefined;
  /** 尽きた tick より**後**（`>`）の `leak` の件数。尽きた tick ちょうどの漏れは含めない */
  leaksAfterExhausted: number;
  /** `leak` の件数（全体） */
  leaksTotal: number;
  /** 各 `leak` の tick（同じ tick の2件は2つ並ぶ）。tuning-log で漏れの時刻を読むため */
  leakTicks: number[];
  /** 最後に札を出した tick。0 は一度も出していない（run-summary の `lastPlayTick` と同じ定義） */
  lastPlayTick: number;
  /** マナ収入の合計（初期マナ＋城の基本収入＋魔力炉の産出。run-summary の `manaIncomeTotal` と同じ定義） */
  manaIncomeTotal: number;
  /** 最後に札を出した tick が終わった時点のマナ（run-summary の `lastPlayMana` と同じ定義） */
  lastPlayMana: number;
}

export interface StageCalibrationResult extends CalibrationTally {
  /** `SIMULATION_MAX_TICKS` で打ち切ったランは 'playing'（勝ちに数えない。§2） */
  outcome: RunOutcome;
  /** 決着（または打ち切り）の tick */
  ticks: number;
  lifeLeft: number;
  /** 全 tick のイベント列（陰性対照で2つの腕の一致を検査するため） */
  eventLog: readonly TickEvent[];
}

export const emptyCalibrationTally = (): CalibrationTally => ({
  exhaustedTick: undefined,
  leaksAfterExhausted: 0,
  leaksTotal: 0,
  leakTicks: [],
  lastPlayTick: 0,
  manaIncomeTotal: MANA_INITIAL,
  lastPlayMana: 0,
});

/**
 * `stepTick` の後の状態を1つ足し込む（純粋。元の集計は変えない）
 *
 * 尽きた tick を先に確定してから漏れを数える。こうすると尽きた tick ちょうどの漏れは
 * `state.tick > exhaustedTick` を満たさず、「尽きた後」に入らない（§2 の `>`）。
 */
export const tallyCalibrationTick = (tally: CalibrationTally, state: CombatState): CalibrationTally => {
  const exhaustedTick =
    tally.exhaustedTick === undefined && state.deck.drawPile.length === 0 ? state.tick : tally.exhaustedTick;
  const leaks = state.events.filter((e) => e.kind === 'leak').length;
  const isAfterExhausted = exhaustedTick !== undefined && state.tick > exhaustedTick;
  const hasPlayed = state.events.some((e) => e.kind === 'played');
  const manaIncome = state.events.reduce((sum, e) => (e.kind === 'mana' ? sum + e.amount : sum), 0);
  return {
    exhaustedTick,
    leaksAfterExhausted: tally.leaksAfterExhausted + (isAfterExhausted ? leaks : 0),
    leaksTotal: tally.leaksTotal + leaks,
    leakTicks: [...tally.leakTicks, ...Array.from({ length: leaks }, () => state.tick)],
    lastPlayTick: hasPlayed ? state.tick : tally.lastPlayTick,
    manaIncomeTotal: tally.manaIncomeTotal + manaIncome,
    lastPlayMana: hasPlayed ? state.mana : tally.lastPlayMana,
  };
};

/**
 * 1ステージを単独で回す
 *
 * ループは `simulateRunCollecting`（domain/combat/run-simulation.ts）と同じ形で、
 * 違いは `stepTick` に差し替えを渡すことと、毎 tick の状態を集計に足すことだけ。
 * 差し替えなしなら `simulateRunCollecting` と結果・イベント列が一致する（テストで固定）。
 */
export const runStageForCalibration = ({
  stage, cards, seed, strategy, randomFactory, enemyOverrides,
}: StageCalibrationInput): StageCalibrationResult => {
  const random = randomFactory(seed);
  let state = createCombatState(createDeck(cards, () => random.random()), stage.waves, LIFE_INITIAL);
  let tally = emptyCalibrationTally();
  const eventLog: TickEvent[] = [];
  const options = { enemyAbilities: enemyOverrides };
  while (state.outcome === 'playing' && state.tick < SIMULATION_MAX_TICKS) {
    state = stepTick(state, strategy(state, stage.map), stage.map, options);
    tally = tallyCalibrationTick(tally, state);
    eventLog.push(...state.events);
  }
  return { ...tally, outcome: state.outcome, ticks: state.tick, lifeLeft: state.life, eventLog };
};
