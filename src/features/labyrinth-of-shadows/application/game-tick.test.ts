import { createAdvanceGame, TickInput } from './game-tick';
import { gameStateFactory } from './entity-factory';
import type { GameState } from '../domain/types';
import { capEnemySpeed } from '../domain/services/speed';
import { GAME_BALANCE } from '../domain/constants';
import { GameStateBuilder } from '../test-helpers/game-state-builder';
import { createAudioPortStub } from '../test-helpers/audio-port-stub';

const audioPort = createAudioPortStub();
const advanceGame = createAdvanceGame(audioPort);

const NO_INPUT: TickInput = {
  left: false, right: false, forward: false, backward: false, hide: false, sprint: false, throwStone: false,
};

const setup = (): GameState => gameStateFactory.create('EASY');

describe('advanceGame', () => {
  test('経過時間 dt だけ残り時間が減る', () => {
    const g = setup();
    const before = g.time;
    advanceGame(g, 16, NO_INPUT);
    expect(g.time).toBeCloseTo(before - 16);
    expect(g.gTime).toBeCloseTo(16);
  });

  test('残り時間が尽きると timeout を返す', () => {
    const g = setup();
    g.time = 10;
    const result = advanceGame(g, 16, NO_INPUT);
    expect(result.status).toBe('timeout');
  });

  test('ライフが尽きると gameover を返す', () => {
    const g = setup();
    g.lives = 1;
    // プレイヤー位置に敵を重ね、無敵を切る
    g.invince = 0;
    g.hiding = false;
    const e = g.enemies[0];
    e.active = true;
    e.x = g.player.x;
    e.y = g.player.y;
    const result = advanceGame(g, 16, NO_INPUT);
    expect(result.status).toBe('gameover');
    expect(g.lives).toBe(0);
  });

  test('全鍵所持で出口に重なると victory を返す', () => {
    const g = setup();
    g.keys = g.reqKeys;
    g.player.x = g.exit.x;
    g.player.y = g.exit.y;
    const result = advanceGame(g, 16, NO_INPUT);
    expect(result.status).toBe('victory');
  });

  test('通常フレームは playing と最近敵距離を返す', () => {
    const g = setup();
    const result = advanceGame(g, 16, NO_INPUT);
    expect(result.status).toBe('playing');
    expect(typeof result.closestEnemy).toBe('number');
  });

  test('敵表示タイマーは時間経過で減衰する', () => {
    const g = GameStateBuilder.create().build();
    g.enemyRevealTimer = 100;
    advanceGame(g, 16, NO_INPUT);
    expect(g.enemyRevealTimer).toBe(84);
  });
});

describe('音の口への出力', () => {
  beforeEach(() => jest.clearAllMocks());

  test('最も近い敵との距離から求めた危険度を BGM に渡す', () => {
    // 動かない敵（未起動）は距離 Infinity として扱われ、初期値 99 が最短になる
    const far = GameStateBuilder.create().build();
    advanceGame(far, 16, NO_INPUT);
    expect(audioPort.updateBGM).toHaveBeenLastCalledWith(0);

    // 開けた場所で 2 セル離れた徘徊型: 危険度は 1 - 距離 / 8
    const near = GameStateBuilder.create()
      .withOpenMaze()
      .withPlayer({ x: 1.5, y: 1.5 })
      .withEnemy('wanderer', { x: 3.5, y: 1.5, active: true })
      .build();
    const { closestEnemy } = advanceGame(near, 16, NO_INPUT);
    expect(closestEnemy).toBeCloseTo(2);
    expect(audioPort.updateBGM).toHaveBeenLastCalledWith(1 - closestEnemy / 8);
  });
});

describe('Phase2: 石投げと索敵の統合', () => {
  const idleInput = NO_INPUT;

  it('throwStone 入力で石が減り弾が生成される', () => {
    const g = gameStateFactory.create('NORMAL');
    const before = g.stones;
    advanceGame(g, 16, { ...idleInput, throwStone: true });
    expect(g.stones).toBe(before - 1);
    expect(g.stoneProjectiles).toHaveLength(1);
  });

  it('敵に渡る速度はプレイヤー速度の0.9倍を超えない', () => {
    // GAME_BALANCE.player.MOVE_SPEED * MAX_SPEED_RATIO を超える eSpeed を強制しても
    // capEnemySpeed でキャップされることを確認する（capEnemySpeed を export して直接検証）
    expect(capEnemySpeed(999)).toBeCloseTo(
      GAME_BALANCE.player.MOVE_SPEED * GAME_BALANCE.enemy.MAX_SPEED_RATIO
    );
    expect(capEnemySpeed(0.001)).toBe(0.001);
  });

  it('TickResult は alerts 配列を返す', () => {
    const g = gameStateFactory.create('NORMAL');
    const result = advanceGame(g, 16, idleInput);
    expect(Array.isArray(result.alerts)).toBe(true);
  });

  it('罠を踏むと騒音半径内の敵が search 状態でその地点へ向かう', () => {
    // 敵を罠から 6 セル（小石半径5の外・罠半径8の内）に配置して advanceGame を1tick
    const g = GameStateBuilder.create('EASY')
      .withPlayer({ x: 1.5, y: 1.5 })
      .withItem('trap', 1, 1)
      .withEnemy('chaser', { x: 7.5, y: 1.5, active: true, aiState: 'patrol' })
      .build();
    advanceGame(g, 16, idleInput);
    expect(g.enemies[0].aiState).toBe('search');
    expect(g.enemies[0].lastSeenX).toBeCloseTo(1.5);
  });

  it('useTool 入力で手の加速が消費され発動する', () => {
    const g = GameStateBuilder.create('EASY').build();
    g.tool = 'speed';
    advanceGame(g, 16, { ...idleInput, useTool: true });
    expect(g.tool).toBeUndefined();
    expect(g.speedBoost).toBeGreaterThan(0);
  });
});

describe('初級の追跡とスコア', () => {
  it('初級の追跡型は、見つけて追い、見失うと捜索し、あきらめて巡回に戻る', () => {
    const easy = gameStateFactory.create('EASY');
    const chaser = easy.enemies.find(e => e.type === 'chaser')!;
    const g = GameStateBuilder.create('EASY').withPlayer({ x: 1.5, y: 1.5 }).build();
    Object.assign(g, { sightRange: easy.sightRange, searchDuration: easy.searchDuration, eSpeed: easy.eSpeed });
    g.enemies = [{ ...chaser, x: 3.5, y: 1.5, dir: Math.PI, active: true }];

    const seen: string[] = [];
    const step = () => {
      const { alerts } = advanceGame(g, 16, NO_INPUT);
      seen.push(...alerts.map(a => a.kind));
    };
    step();
    expect(g.enemies[0].aiState).toBe('chase');

    // 壁の向こうへ逃げ切ったことにする
    g.player.x = 7.5;
    g.player.y = 5.5;
    for (let i = 0; i < 1000 && !(seen.includes('searching') && g.enemies[0].aiState === 'patrol'); i++) step();

    expect(seen.slice(0, 2)).toEqual(['spotted', 'searching']);
    expect(g.stats.spotted).toBe(seen.filter(kind => kind === 'spotted').length);
  });

  it('被弾と使った小石を数え、脱出時の内訳と合計がスコアになる', () => {
    const g = GameStateBuilder.create('NORMAL')
      .withPlayer({ x: 1.5, y: 1.5 })
      .withLives(3)
      .withScore(200)
      .withEnemy('wanderer', { x: 1.7, y: 1.5 })
      .build();
    advanceGame(g, 16, { ...NO_INPUT, throwStone: true });
    expect(g.stats).toEqual({ spotted: 0, hits: 1, stonesUsed: 1, evaded: 0, toolsUsed: 0 });

    g.keys = g.reqKeys;
    Object.assign(g.player, { x: g.exit.x, y: g.exit.y });
    expect(advanceGame(g, 16, NO_INPUT).status).toBe('victory');

    expect(g.scoreBreakdown).toMatchObject({ explore: 150, lives: 200, noDamage: 0, stealth: 500, multiplier: 1.5 });
    expect(g.score).toBe(g.scoreBreakdown!.total);
  });
});
