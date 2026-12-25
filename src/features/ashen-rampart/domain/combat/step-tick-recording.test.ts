/**
 * 1 tick ごとの状態の記録
 *
 * 全ステージを、作戦どおりの操作と種を固定したでたらめな操作の両方で通しで進め、
 * 毎 tick の状態（イベントの並びを含む）の要約を比べる。段階の順番や計算が変わると失敗する。
 */
import { createHash } from 'crypto';
import { createSeededRandom } from '../../../../tests/seeded-random';
import { SeededRandom } from '../../infrastructure/random/seeded-random';
import { CARD_IDS, UPGRADED_CARD_IDS } from '../cards/card-pool';
import { createDeck } from '../cards/deck';
import { STAGES } from '../expedition/stage-pool';
import type { StageDefinition } from '../expedition/stage-definition';
import { createCombatState } from './combat-state';
import type { EnemyAbilityOverrides } from './enemies';
import { greedyStrategy, rampStrategy, SIMULATION_MAX_TICKS, type Strategy } from './run-simulation';
import { stepTick } from './step-tick';

const DECK = [...CARD_IDS, ...UPGRADED_CARD_IDS];

/** 却下される操作も混ざる、でたらめな操作 */
const createScrambledStrategy = (seed: number): Strategy => {
  const random = createSeededRandom(seed);
  const pick = (size: number) => Math.floor(random() * size);
  return (_state, map) => {
    const roll = random();
    const handIndex = pick(6);
    const pos = { x: pick(map.width + 1), y: pick(map.height + 1) };
    if (roll < 0.3) return [{ kind: 'play-card', handIndex, pos }];
    if (roll < 0.35) return [{ kind: 'play-card', handIndex }];
    if (roll < 0.37) return [{ kind: 'discard', handIndex }];
    if (roll < 0.45) return [{ kind: 'reactivate', emberIndex: pick(3) }];
    if (roll < 0.55) return [{ kind: 'choose-levy', optionIndex: pick(3) }, { kind: 'play-card', handIndex, pos }];
    return [];
  };
};

const play = (stage: StageDefinition, strategy: Strategy, mana: number, enemyAbilities?: EnemyAbilityOverrides) => {
  const random = new SeededRandom(7);
  let state = { ...createCombatState(createDeck(DECK, () => random.random()), stage.waves), mana };
  const digest = createHash('sha256');
  const events: Record<string, number> = {};
  while (state.outcome === 'playing' && state.tick < SIMULATION_MAX_TICKS) {
    state = stepTick(state, strategy(state, stage.map), stage.map, { enemyAbilities });
    digest.update(JSON.stringify(state));
    for (const event of state.events) {
      const kind = event.kind === 'rejected' ? `rejected:${event.reason}` : event.kind;
      events[kind] = (events[kind] ?? 0) + 1;
    }
  }
  return { outcome: state.outcome, tick: state.tick, life: state.life, events, digest: digest.digest('hex').slice(0, 16) };
};

describe('1 tick ごとの状態の記録', () => {
  it.each(STAGES.map(stage => ({ name: stage.name, stage })))('$name', ({ stage }) => {
    expect({
      greedy: play(stage, greedyStrategy, 3),
      ramp: play(stage, rampStrategy, 3),
      rich: play(stage, greedyStrategy, 200),
      scrambled: play(stage, createScrambledStrategy(11), 200),
      scrambledWithoutAbilities: play(stage, createScrambledStrategy(12), 200, new Map([['warden', {}], ['mender', {}]])),
    }).toMatchSnapshot();
  });
});
