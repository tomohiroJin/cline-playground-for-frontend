// 自由対戦の1レースを、画面なしで最後まで進めるテスト（逆転・ハイライト・結果のまとめ）

import { createInsideDriver, createIdleDriver, type CreateDriver } from '../../__tests__/helpers/campaign-drivers';
import type { HighlightEvent } from '../../domain/highlight/types';
import { soundEngine } from '../../infrastructure/audio/sound-engine';
import { createSeededRandom } from '../../../../tests/seeded-random';
import { createRaceSession, type RaceControls, type RaceSession } from './race-session';
import { updateRace } from './race-update';

const FRAME_MS = 16;

type Finish = Parameters<RaceControls['onFinish']>;

/** CPU 戦を最後まで走る（カードなし）。毎フレームの様子も見られる */
const playCpuRace = (createDriver: CreateDriver, onFrame: (session: RaceSession) => void = () => {}) => {
  const session = createRaceSession({
    mode: 'cpu', demo: false, course: 0, speed: 1, cpu: 1, laps: 3, colors: [0, 1],
  });
  const keys: Record<string, boolean> = {};
  let finish: Finish | undefined;
  const controls: RaceControls = {
    phase: { current: 'countdown' },
    paused: { current: false },
    winner: { current: null },
    cardsEnabled: { current: false },
    keys: { current: keys },
    touch: { current: { L: false, R: false, D: false } },
    setPhase: (phase) => { controls.phase.current = phase; },
    onDemoEnd: () => {},
    onFinish: (...args) => { finish = args; },
  };
  const drive = createDriver(session.course.points);
  for (let frame = 0; frame < 60 * 120 && !finish; frame++) {
    jest.advanceTimersByTime(FRAME_MS);
    if (controls.phase.current === 'race') {
      const { left, right } = drive(session.players[0]);
      keys.a = left;
      keys.d = right;
    }
    updateRace(session, controls);
    onFrame(session);
  }
  if (!finish) throw new Error('レースが終わらない');
  const [results, highlights, p1Time] = finish;
  return { session, results, highlights, p1Time };
};
const countOf = (events: readonly HighlightEvent[], type: string, player: number) =>
  events.filter(e => e.type === type && e.player === player).length;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2025-01-01T00:00:00Z') });
  jest.spyOn(Math, 'random').mockImplementation(createSeededRandom(7));
  (Object.keys(soundEngine) as (keyof typeof soundEngine)[]).forEach(name => {
    jest.spyOn(soundEngine, name).mockReturnValue(false);
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('CPU 戦の逆転', () => {
  it('内側を走って前に出たままなら、「逆転」は1回までしか数えない', () => {
    const { session } = playCpuRace(createInsideDriver);
    expect(countOf(session.highlights.events, 'overtake', 0)).toBeLessThanOrEqual(1);
  });
});

describe('ハイライトの合計', () => {
  it('曲がらずに負けた時、CPU の分は入らず、CPU の通知も出さない', () => {
    const shown = new Set<number>();
    const { session, highlights } = playCpuRace(
      createIdleDriver, s => s.notifications.forEach(n => shown.add(n.player)),
    );
    const { events } = session.highlights;
    expect(events.some(e => e.player === 1)).toBe(true);
    const own = events.filter(e => e.player === 0);
    const total = highlights.flatMap(h => h.summary).reduce((sum, h) => sum + h.totalScore, 0);
    expect(total).toBe(own.reduce((sum, e) => sum + e.score, 0));
    expect(shown.has(1)).toBe(false);
  });
});

describe('結果', () => {
  it('負けた時も、自分の周と CPU の周を混ぜず、差を出す', () => {
    const { results, p1Time } = playCpuRace(createIdleDriver);
    const [p1, cpu] = results.racers;
    expect(results.winnerIndex).toBe(1);
    expect(p1Time).toBeNull();
    expect(cpu).toMatchObject({ name: 'CPU', isFinished: true });
    expect(cpu.lapTimes).toHaveLength(3);
    expect(cpu.timeMs).toBe(cpu.lapTimes.reduce((a, b) => a + b, 0));

    // 走り終えていない分は、CPU が同じ所を通った時刻との差から見積もる
    expect(p1).toMatchObject({ name: 'P1', isFinished: false });
    expect(p1.lapTimes.length).toBeLessThan(3);
    expect(p1.timeMs).toBeGreaterThan(cpu.timeMs);
    expect(p1.fastestLapMs).toBe(Math.min(...p1.lapTimes));
    expect(results.gapMs).toBeCloseTo(p1.timeMs - cpu.timeMs);
    // 無操作は1周で約2秒ずつ遅れる
    expect(results.gapMs).toBeGreaterThan(2000);
    expect(results.gapMs).toBeLessThan(15_000);
  });

  it('勝った時は、自分のタイムを記録に渡す', () => {
    const { results, p1Time } = playCpuRace(createInsideDriver);
    expect(results.winnerIndex).toBe(0);
    expect(p1Time).toBe(results.racers[0].timeMs);
    expect(results.gapMs).toBeGreaterThan(0);
  });
});
