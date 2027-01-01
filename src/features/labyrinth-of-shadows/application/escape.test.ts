/**
 * 2本目からの鍵（影が隠れ場所を覗く）と、最後の鍵（扉まで逃げ切る）の流れを確かめる
 */
import { createSeededRandom } from '../../../tests/seeded-random';
import { distance } from '../../../shared/utils/math-utils';
import { GAME_BALANCE } from '../domain/constants';
import type { Difficulty, Entity, GameState } from '../domain/types';
import { findSuspectedSpot } from '../domain/services/key-call';
import { walkingDistances } from '../domain/services/pathfinding';
import { createAudioPortStub } from '../test-helpers/audio-port-stub';
import { gameStateFactory } from './entity-factory';
import { createAdvanceGame, type TickInput } from './game-tick';

const advanceGame = createAdvanceGame(createAudioPortStub());
const FRAME = 33;
const IDLE: TickInput = {
  left: false, right: false, forward: false, backward: false, hide: false, sprint: false, throwStone: false,
};
const HIDE: TickInput = { ...IDLE, hide: true };

const chasersOf = (g: GameState) => g.enemies.filter(e => e.type === 'chaser');
const keysOf = (g: GameState) => g.items.filter(i => i.type === 'key');
const cell = (v: number) => Math.floor(v);
const stepsFrom = (g: GameState, { x, y }: Entity) => walkingDistances(g.maze, cell(x), cell(y));

const createGame = (difficulty: Difficulty, seed = 1): GameState => {
  jest.spyOn(Math, 'random').mockImplementation(createSeededRandom(seed));
  const g = gameStateFactory.create(difficulty, [], 'quiet');
  g.enemies = chasersOf(g);
  return g;
};

const takeKey = (g: GameState, index: number): void => {
  const key = keysOf(g)[index];
  Object.assign(g.player, { x: key.x + 0.5, y: key.y + 0.5 });
  advanceGame(g, FRAME, IDLE);
};

/** 1本目をやり過ごしたことにして、2本目を取る */
const takeSecondKey = (g: GameState): Entity => {
  takeKey(g, 0);
  chasersOf(g).forEach(e => { e.keyCall = undefined; e.aiState = 'patrol'; });
  takeKey(g, 1);
  return findSuspectedSpot(g)!;
};

const run = (g: GameState, ms: number, input: TickInput, until: () => boolean): void => {
  for (let t = 0; t < ms && !until(); t += FRAME) advanceGame(g, FRAME, input);
};

afterEach(() => jest.restoreAllMocks());

describe('2本目からの鍵', () => {
  test('1本目では疑われず、2本目では鍵にいちばん近い隠れ場所が疑われる', () => {
    const g = createGame('NORMAL');
    takeKey(g, 0);
    expect(findSuspectedSpot(g)).toBeUndefined();

    const h = createGame('NORMAL');
    const spot = takeSecondKey(h);
    const steps = stepsFrom(h, h.player);
    const walk = (s: Entity) => steps[cell(s.y)][cell(s.x)];
    expect(walk(spot)).toBe(Math.min(...h.hideSpots.map(walk)));
    expect(h.msg).toContain('近くの青い光');
  });

  test('疑われた場所に隠れ続けると、覗かれて見つかる', () => {
    const g = createGame('NORMAL', 3);
    const spot = takeSecondKey(g);
    Object.assign(g.player, spot);
    run(g, 40000, HIDE, () => { g.energy = 100; return g.stats.hits > 0; });
    expect(g.stats.hits).toBe(1);
    expect(g.hitCause).toBe('inspected');
  });

  test('別の場所に隠れていれば、影は覗いたあと闇に消え、加点される', () => {
    const g = createGame('NORMAL', 3);
    const spot = takeSecondKey(g);
    const other = g.hideSpots.reduce((a, b) =>
      (distance(b.x, b.y, spot.x, spot.y) > distance(a.x, a.y, spot.x, spot.y) ? b : a));
    Object.assign(g.player, other);
    const before = g.score;
    run(g, 60000, HIDE, () => { g.energy = 100; return chasersOf(g).every(e => !e.active); });
    expect(g.stats.hits).toBe(0);
    expect(chasersOf(g).every(e => !e.active)).toBe(true);
    expect(g.score).toBe(before + GAME_BALANCE.scoring.EVADE_BONUS);
  });

  test('隠れたまま投げた小石で、覗きに来る影を逸らせる', () => {
    const g = createGame('NORMAL', 3);
    const spot = takeSecondKey(g);
    Object.assign(g.player, spot);
    advanceGame(g, FRAME, HIDE);
    const inspector = g.enemies.find(e => e.keyCall?.inspect)!;
    const stones = g.stones;
    advanceGame(g, FRAME, { ...HIDE, throwStone: true });
    expect(g.stones).toBe(stones - 1);
    // 影のそばに落ちたことにする
    Object.assign(g.stoneProjectiles[0], { x: inspector.x, y: inspector.y, traveled: GAME_BALANCE.stone.THROW_RANGE });
    advanceGame(g, FRAME, HIDE);
    expect(inspector.keyCall?.inspect).toBeUndefined();
    expect(findSuspectedSpot(g)).toBeUndefined();
  });
});

test('鍵が鳴っている間は、触れた後もまた追ってくる', () => {
  const g = createGame('NORMAL', 3);
  takeKey(g, 0);
  const [e] = chasersOf(g);
  Object.assign(e, { x: g.player.x + 0.2, y: g.player.y });
  advanceGame(g, FRAME, IDLE);
  expect(g.stats.hits).toBe(1);
  expect(e.keyCall?.phase).toBe('coming');
  expect(e.keyCall?.wait).toBeGreaterThan(0);
});

describe('最後の鍵', () => {
  /** 最後の1本だけを残した状態から取る */
  const takeLastKey = (g: GameState): void => {
    keysOf(g).slice(0, -1).forEach(k => { k.got = true; g.keys++; });
    takeKey(g, g.reqKeys - 1);
  };

  test.each(['EASY', 'NORMAL', 'HARD'] as const)('%s で、影がすべて、扉と反対の側から追い始める', difficulty => {
    let behind = 0;
    let total = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const g = createGame(difficulty, seed);
      takeLastKey(g);
      expect(g.escaping).toBe(true);
      expect(g.msg).toContain('扉へ');
      const toExit = stepsFrom(g, g.exit);
      const mine = toExit[cell(g.player.y)][cell(g.player.x)];
      chasersOf(g).forEach(e => {
        expect(e.keyCall?.relentless).toBe(true);
        expect(distance(e.x, e.y, g.player.x, g.player.y)).toBeGreaterThan(GAME_BALANCE.enemy.MIN_APPEAR_DISTANCE);
        total++;
        if (toExit[cell(e.y)][cell(e.x)] >= mine) behind++;
      });
    }
    // 鍵が行き止まりにあると、扉と反対の側が無いので、横の枝道から来る
    expect(behind / total).toBeGreaterThan(0.75);
  });

  test('それまでに影をやり過ごした回数だけ、目覚めが遅れる', () => {
    const waitAfter = (evaded: number) => {
      const g = createGame('NORMAL', 3);
      g.stats.evaded = evaded;
      takeLastKey(g);
      return chasersOf(g)[0].keyCall!.wait;
    };
    expect(waitAfter(2) - waitAfter(0)).toBeCloseTo(GAME_BALANCE.escape.HEAD_START_PER_EVADE * 2);
  });

  test('隠れても影は消えず、捜し終えるとまた追ってくる', () => {
    const g = createGame('NORMAL', 3);
    takeLastKey(g);
    const far = g.hideSpots.reduce((a, b) =>
      (distance(b.x, b.y, g.player.x, g.player.y) > distance(a.x, a.y, g.player.x, g.player.y) ? b : a));
    Object.assign(g.player, far);
    run(g, 20000, HIDE, () => { g.energy = 100; return g.stats.hits > 0; });
    expect(chasersOf(g).every(e => e.active && (e.keyCall?.relentless || e.aiState !== 'patrol'))).toBe(true);
  });

  test('触れられた後も、少し間をおいてまた追ってくる', () => {
    const g = createGame('NORMAL', 3);
    takeLastKey(g);
    const [e] = chasersOf(g);
    Object.assign(e, { x: g.player.x + 0.2, y: g.player.y });
    advanceGame(g, FRAME, IDLE);
    expect(g.stats.hits).toBe(1);
    expect(g.hitCause).toBe('escape');
    run(g, 15000, HIDE, () => !!e.keyCall);
    expect(e.active).toBe(true);
    expect(e.keyCall?.relentless || e.aiState === 'chase').toBe(true);
  });

  test('落とした鍵の拾い直しで本数がそろったときも、逃走が始まる', () => {
    const g = createGame('NORMAL', 3);
    keysOf(g).slice(1).forEach(k => { k.got = true; g.keys++; });
    keysOf(g)[0].dropped = true;
    takeKey(g, 0);
    expect(g.escaping).toBe(true);
  });
});

describe('配置の公平さ', () => {
  test.each(['EASY', 'NORMAL', 'HARD'] as const)('%s で、罠は開始地点から離れ、隠れ場所は鍵のすぐ隣に無い', difficulty => {
    let tight = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const g = createGame(difficulty, seed);
      const fromStart = stepsFrom(g, g.player);
      g.items.filter(i => i.type === 'trap').forEach(t => expect(fromStart[t.y][t.x]).toBeGreaterThanOrEqual(5));
      if (keysOf(g).some(k => {
        const steps = stepsFrom(g, k);
        return g.hideSpots.some(s => steps[cell(s.y)][cell(s.x)] < GAME_BALANCE.hiding.MIN_KEY_DISTANCE);
      })) tight++;
    }
    // 鍵の多い上級では、遠すぎる隠れ場所よりは近いほうを選ぶ迷路がまれにある
    expect(tight).toBeLessThanOrEqual(10);
  });
});
