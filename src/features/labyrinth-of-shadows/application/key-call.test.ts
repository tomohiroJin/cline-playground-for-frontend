/**
 * 鍵を取ると影が来る流れを、1フレームずつ進めて確かめる
 */
import { createSeededRandom } from '../../../tests/seeded-random';
import { distance } from '../../../shared/utils/math-utils';
import { CONFIG } from '../domain/config';
import { GAME_BALANCE } from '../domain/constants';
import type { Difficulty, GameState, Item } from '../domain/types';
import { isInHideSpot } from '../domain/services/hide-spot';
import { findRouteToHideSpot } from '../domain/services/key-call';
import { mazeService } from '../domain/services/maze-service';
import { walkingDistances } from '../domain/services/pathfinding';
import { createAudioPortStub } from '../test-helpers/audio-port-stub';
import { gameStateFactory } from './entity-factory';
import { createAdvanceGame, type TickInput } from './game-tick';

const audioPort = createAudioPortStub();
const advanceGame = createAdvanceGame(audioPort);
const FRAME = 33;
const IDLE: TickInput = {
  left: false, right: false, forward: false, backward: false, hide: false, sprint: false, throwStone: false,
};
const HIDE: TickInput = { ...IDLE, hide: true };

const chasersOf = (g: GameState) => g.enemies.filter(e => e.type === 'chaser');
const keysOf = (g: GameState) => g.items.filter(i => i.type === 'key');

/** 種を固定して始め、徘徊型とテレポート型を除いた状態 */
const createGame = (difficulty: Difficulty, seed = 1): GameState => {
  jest.spyOn(Math, 'random').mockImplementation(createSeededRandom(seed));
  const g = gameStateFactory.create(difficulty, [], 'quiet');
  g.enemies = chasersOf(g);
  return g;
};

/** 鍵の場所へ移して、1フレーム進めて取る */
const takeKey = (g: GameState, key: Item): void => {
  g.player.x = key.x + 0.5;
  g.player.y = key.y + 0.5;
  advanceGame(g, FRAME, IDLE);
};

/** 最寄りの隠れ場所へ、走らずに歩いて入る */
const walkIntoHideSpot = (g: GameState): void => {
  for (const cell of findRouteToHideSpot(g)) {
    while (distance(g.player.x, g.player.y, cell.x, cell.y) > 0.1) {
      g.player.angle = Math.atan2(cell.y - g.player.y, cell.x - g.player.x);
      advanceGame(g, FRAME, { ...IDLE, forward: true });
    }
  }
};

beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

describe('鍵を取ったとき', () => {
  test('音が響き、「何かが気づいた…」と出て、追跡型が鍵の場所を捜しに来る', () => {
    const g = createGame('NORMAL');
    const [key] = keysOf(g);
    takeKey(g, key);

    expect(g.msg).toContain('何かが気づいた…');
    expect(audioPort.play).toHaveBeenCalledWith('keyEcho', expect.any(Number));
    chasersOf(g).forEach(e => expect(e).toMatchObject({
      active: true, aiState: 'search', keyCall: { phase: 'coming', key: { x: key.x + 0.5, y: key.y + 0.5 } },
    }));
  });

  test('初級では1つ目の鍵で捜しに来て、2つ目（最後）で逃走になる', () => {
    const g = createGame('EASY');
    const [first, second] = keysOf(g);
    takeKey(g, first);
    expect(chasersOf(g)[0].keyCall).toBeDefined();

    chasersOf(g)[0].keyCall = undefined;
    takeKey(g, second);
    expect(chasersOf(g)[0].keyCall?.relentless).toBe(true);
    expect(g.msg).not.toContain('何かが気づいた…');
  });

  test('落とした鍵の拾い直しでは来ない', () => {
    const g = createGame('NORMAL');
    const [key] = keysOf(g);
    key.dropped = true;
    takeKey(g, key);
    expect(chasersOf(g).every(e => !e.keyCall)).toBe(true);
  });

  test('影は、鍵の場所と隠れ場所までの道のどこからも見えない、直線でも離れた所から現れる', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const g = createGame('NORMAL', seed);
      takeKey(g, keysOf(g)[0]);
      const visible = findRouteToHideSpot(g).filter(c =>
        chasersOf(g).some(e => mazeService.hasLineOfSight(g.maze, c.x, c.y, e.x, e.y))
      );
      expect(visible).toEqual([]);
      chasersOf(g).forEach(e =>
        expect(distance(e.x, e.y, g.player.x, g.player.y)).toBeGreaterThan(GAME_BALANCE.enemy.MIN_APPEAR_DISTANCE)
      );
    }
  });

  test('すでに追ってきている影は、そのまま追い続ける', () => {
    const g = createGame('NORMAL');
    const [chasing] = chasersOf(g);
    Object.assign(chasing, { active: true, aiState: 'chase', lastSeenX: chasing.x, lastSeenY: chasing.y });
    takeKey(g, keysOf(g)[0]);
    expect(chasersOf(g).map(e => !!e.keyCall)).toEqual([false, true]);
  });

  test('小石の音を聞いた影は、鍵の音を忘れて石の方へ向かい、捜し終えると消える', () => {
    const g = createGame('NORMAL');
    takeKey(g, keysOf(g)[0]);
    const [e] = chasersOf(g);
    g.stoneProjectiles = [{ x: e.x, y: e.y, dirX: 1, dirY: 0, traveled: GAME_BALANCE.stone.THROW_RANGE }];
    const stone = { x: e.x, y: e.y };
    advanceGame(g, FRAME, IDLE);
    expect(e.keyCall?.noiseLeft).toBeLessThanOrEqual(0);
    expect(e).toMatchObject({ aiState: 'search', lastSeenX: stone.x, lastSeenY: stone.y, keyCall: { key: stone, inspect: undefined } });
  });
});

describe('隠れる猶予', () => {
  test.each(['EASY', 'NORMAL', 'HARD'] as const)(
    '%s で、どの鍵を取っても、走らずに最寄りの隠れ場所へ入るまで影は着かない',
    difficulty => {
      let unseen = 0;
      let total = 0;
      for (let seed = 1; seed <= 60; seed++) {
        for (let k = 0; k < CONFIG.difficulties[difficulty].keys; k++) {
          const g = createGame(difficulty, seed);
          takeKey(g, keysOf(g)[k]);
          // 道の途中でほかの鍵を拾うと、最後の逃走が始まってしまう
          g.items = [];
          walkIntoHideSpot(g);

          expect(isInHideSpot(g.hideSpots, g.player.x, g.player.y)).toBe(true);
          expect(g.stats.hits).toBe(0);
          total++;
          if (g.stats.spotted === 0) unseen++;
        }
      }
      // 見られずに入れなければ、隠れても意味がない
      expect(unseen / total).toBeGreaterThan(0.8);
    }
  );

  test.each(['EASY', 'NORMAL', 'HARD'] as const)('%s で、どの鍵からも歩いて14セル（約6秒）以内に隠れ場所がある', difficulty => {
    for (let seed = 1; seed <= 200; seed++) {
      const g = createGame(difficulty, seed);
      keysOf(g).forEach(key => {
        const steps = walkingDistances(g.maze, key.x, key.y);
        const nearest = Math.min(...g.hideSpots.map(s => steps[Math.floor(s.y)][Math.floor(s.x)]));
        expect(nearest).toBeLessThanOrEqual(14);
      });
    }
  });
});

describe('隠れたときと、隠れないとき', () => {
  /** 影が来るまで輪の中で待ち、近づいたら隠れる */
  const waitInSpot = (g: GameState, frames: number): void => {
    for (let i = 0; i < frames && chasersOf(g).some(e => e.keyCall); i++) {
      const near = chasersOf(g).some(e => e.active && distance(e.x, e.y, g.player.x, g.player.y) < 8);
      advanceGame(g, FRAME, near ? HIDE : IDLE);
    }
  };

  test('隠れてやり過ごすと、影は鍵の場所を捜してから闇に消え、しばらくして戻る', () => {
    const g = createGame('NORMAL', 3);
    takeKey(g, keysOf(g)[0]);
    walkIntoHideSpot(g);
    waitInSpot(g, 900);

    expect(g.stats).toMatchObject({ hits: 0, spotted: 0 });
    expect(chasersOf(g).map(e => e.active)).toEqual([false, false]);
    expect(g.msg).toContain('🌑 影は闇に消えた…');

    const { VANISH_DURATION } = GAME_BALANCE.keyCall;
    g.player.x = -99; // 影から十分に離れた場所
    for (let t = 0; t <= VANISH_DURATION; t += FRAME) advanceGame(g, FRAME, IDLE);
    expect(chasersOf(g).some(e => e.active)).toBe(true);
  });

  test('隠れずにいると、鍵の音を頼りに、離れた場所まで追ってくる', () => {
    const g = createGame('NORMAL', 3);
    const [key] = keysOf(g);
    takeKey(g, key);
    walkIntoHideSpot(g);
    const far = distance(g.player.x, g.player.y, key.x + 0.5, key.y + 0.5);
    expect(far).toBeGreaterThan(2);
    for (let i = 0; i < 600 && g.stats.hits === 0; i++) advanceGame(g, FRAME, IDLE);

    expect(g.stats.hits).toBe(1);
  });
});
