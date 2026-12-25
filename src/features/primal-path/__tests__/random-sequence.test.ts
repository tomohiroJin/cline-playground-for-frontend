/**
 * 種を固定した乱数での結果の記録。乱数を呼ぶ順番か回数が変わると、値がずれて失敗する
 */
import { createSeededRandom } from '../../../tests/seeded-random';
import { FULL_TREE, simulateRun } from '../__sim__/run-simulator';
import type { EvoStrategy } from '../__sim__/run-simulator';
import { RANDOM_EVENTS } from '../domain/constants/event';
import { computeEventResult } from '../domain/event/event-service';
import { gameReducer } from '../presentation/hooks/reducers/game-reducer';
import { initialState } from '../presentation/hooks/use-game-state';

const STRATEGIES: readonly EvoStrategy[] = ['greedy-atk', 'random', 'balanced', 'rit-burst'];

describe('乱数の順番と回数', () => {
  let random: () => number;

  beforeEach(() => {
    random = createSeededRandom(20261225);
    jest.spyOn(Math, 'random').mockImplementation(() => random());
    jest.useFakeTimers({ now: new Date('2026-12-25T01:02:03.456Z') });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it.each(STRATEGIES)('1ランを最後まで遊ぶ（進化の選び方: %s）', evoStrategy => {
    const runs = [1, 2, 3, 4].map(seed => {
      const { powerCurve, ...result } = simulateRun({
        di: seed % 2, totemId: 'pack', evoStrategy, seed,
        tree: FULL_TREE,
      });
      return JSON.stringify({ ...result, power: powerCurve.map(p => `${p.effAtk}/${p.def}/${p.mhp}/${p.allies}`).join(' ') });
    });
    expect(runs).toMatchSnapshot();
  });

  it('ランの開始・エンドレスの続行・終了の記録', () => {
    let state = gameReducer(initialState(), { type: 'START_RUN', di: 0, loopOverride: 0, totemId: 'flame' });
    const log: unknown[] = [state.run?.bms, state.run?.startedAt, state.evoPicks.map(e => e.n), state.evoKeystone?.id];
    for (let i = 0; i < 5; i++) {
      state = gameReducer(state, { type: 'ENDLESS_CONTINUE' });
      log.push([state.run?.bms, state.evoPicks.map(e => e.n), state.evoKeystone?.id]);
    }
    jest.setSystemTime(new Date('2026-12-25T01:05:00.000Z'));
    state = gameReducer(state, { type: 'RECORD_RUN_END', won: false });
    log.push(state.runStats);
    expect({ log: log.map(value => JSON.stringify(value)), next: random() }).toMatchSnapshot();
  });

  it('チャレンジの開始', () => {
    const state = gameReducer(initialState(), { type: 'START_CHALLENGE', challengeId: 'time_trial', di: 0, totemId: 'pack' });
    expect({ run: JSON.stringify(state.run), evo: state.evoPicks.map(e => e.n), next: random() }).toMatchSnapshot();
  });

  it('すべてのイベントのすべての選択肢の結果', () => {
    const { run } = gameReducer(initialState(), { type: 'START_RUN', di: 0, loopOverride: 0, totemId: 'pack' });
    if (!run) throw new Error('ランが始まっていません');
    const results = RANDOM_EVENTS.flatMap(event => event.choices.map(choice => {
      const { nextRun, evoName } = computeEventResult(run, choice, Math.random);
      return `${event.id} ${choice.effect.type} hp${nextRun.hp} atk${nextRun.atk} 仲間${nextRun.al.map(a => a.n).join()} 進化${evoName ?? '-'}`;
    }));
    expect({ results, next: random() }).toMatchSnapshot();
  });
});
