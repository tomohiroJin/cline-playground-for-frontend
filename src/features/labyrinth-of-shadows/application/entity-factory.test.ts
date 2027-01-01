import { OMENS } from '../domain/omens';
import { TOOL_TYPES } from '../domain/services/tools';
import { entityFactory, gameStateFactory } from './entity-factory';
import { CONFIG } from '../domain/config';
import { walkingDistances } from '../domain/services/pathfinding';
import { mazeService } from '../domain/services/maze-service';
import { createSeededRandom } from '../../../tests/seeded-random';
import { GAME_BALANCE } from '../domain/constants';
import { isInHall } from '../domain/services/hall';
import { wallSides } from '../domain/services/wall-side';

describe('labyrinth-of-shadows/entity-factory', () => {
  describe('entityFactory', () => {
    test('プレイヤーを正しく生成する', () => {
      const player = entityFactory.createPlayer(1, 2);
      expect(player.x).toBe(1.5);
      expect(player.y).toBe(2.5);
      expect(player.angle).toBe(0);
      expect(player.stamina).toBe(100);
    });

    test('敵を正しく生成する', () => {
      const enemy = entityFactory.createEnemy(3, 4, 0);
      expect(enemy.x).toBe(3.5);
      expect(enemy.y).toBe(4.5);
      expect(enemy.active).toBe(false);
      expect(enemy.actTime).toBe(4000);
      expect(enemy.lastSeenX).toBe(-1);
    });

    test('敵の活性化時間はインデックスで変わる', () => {
      const enemy0 = entityFactory.createEnemy(0, 0, 0);
      const enemy1 = entityFactory.createEnemy(0, 0, 1);
      expect(enemy1.actTime).toBe(enemy0.actTime + 2500);
    });

    test('アイテムを正しく生成する', () => {
      const item = entityFactory.createItem(2, 3, 'key');
      expect(item.x).toBe(2);
      expect(item.y).toBe(3);
      expect(item.type).toBe('key');
      expect(item.got).toBe(false);
    });

    test('出口を正しく生成する', () => {
      const exit = entityFactory.createExit(5, 6);
      expect(exit.x).toBe(5.5);
      expect(exit.y).toBe(6.5);
    });
  });

  describe('gameStateFactory', () => {
    test('EASYモードでゲーム状態を正しく初期化する', () => {
      const state = gameStateFactory.create('EASY');
      expect(state.difficulty).toBe('EASY');
      expect(state.reqKeys).toBe(2);
      expect(state.lives).toBe(5);
      expect(state.maxLives).toBe(5);
      expect(state.maze.length).toBe(18); // 2セル幅化で 9×2
      expect(state.keys).toBe(0);
      expect(state.hiding).toBe(false);
      expect(state.energy).toBe(100);
      expect(state.score).toBe(0);
    });

    test('NORMALモードでゲーム状態を正しく初期化する', () => {
      const state = gameStateFactory.create('NORMAL');
      expect(state.difficulty).toBe('NORMAL');
      expect(state.reqKeys).toBe(3);
      expect(state.lives).toBe(3);
      expect(state.maze.length).toBe(22); // 2セル幅化で 11×2
    });

    test('HARDモードでゲーム状態を正しく初期化する', () => {
      const state = gameStateFactory.create('HARD');
      expect(state.difficulty).toBe('HARD');
      expect(state.reqKeys).toBe(4);
      expect(state.lives).toBe(3);
      expect(state.maze.length).toBe(28); // 2セル幅化で 14×2
    });

    test('鍵アイテムの数が正しい', () => {
      const state = gameStateFactory.create('EASY');
      const keyItems = state.items.filter(i => i.type === 'key');
      expect(keyItems.length).toBe(2);
    });

    test('？箱の数が正しい', () => {
      const state = gameStateFactory.create('NORMAL', [], 'quiet');
      const trapItems = state.items.filter(i => i.type === 'trap');
      expect(trapItems.length).toBe(3);
    });

    test('敵の数が正しい', () => {
      const state = gameStateFactory.create('HARD');
      expect(state.enemies.length).toBeLessThanOrEqual(4);
    });

    test('新アイテム（回復薬）が生成される', () => {
      const state = gameStateFactory.create('EASY');
      const healItems = state.items.filter(i => i.type === 'heal');
      expect(healItems.length).toBe(2);
    });

    test('始めに道具を1つ持ち、床には別の道具が置かれる', () => {
      const state = gameStateFactory.create('NORMAL', [], 'quiet');
      const onFloor = state.items.filter(i => TOOL_TYPES.some(t => t === i.type));
      expect(onFloor).toHaveLength(1);
      expect(onFloor[0].type).not.toBe(state.tool);
    });

    test('敵タイプが正しく割り当てられる（EASYは徘徊+追跡）', () => {
      const state = gameStateFactory.create('EASY');
      const wanderers = state.enemies.filter(e => e.type === 'wanderer');
      expect(wanderers.length).toBe(1);
      expect(state.enemies.filter(e => e.type === 'chaser')).toHaveLength(1);
    });

    test('敵タイプが正しく割り当てられる（NORMALは徘徊1+追跡2）', () => {
      const state = gameStateFactory.create('NORMAL');
      const wanderers = state.enemies.filter(e => e.type === 'wanderer');
      const chasers = state.enemies.filter(e => e.type === 'chaser');
      expect(wanderers.length).toBe(1);
      expect(chasers.length).toBe(2);
    });

    test('敵タイプが正しく割り当てられる（HARDはテレポート型含む）', () => {
      const state = gameStateFactory.create('HARD');
      const teleporters = state.enemies.filter(e => e.type === 'teleporter');
      expect(teleporters.length).toBeLessThanOrEqual(1);
    });

    test('speedBoostが0で初期化される', () => {
      const state = gameStateFactory.create('EASY');
      expect(state.speedBoost).toBe(0);
    });

    test('敵にBFS関連フィールドが初期化されている', () => {
      const enemy = entityFactory.createEnemy(3, 4, 0, 'chaser');
      expect(enemy.type).toBe('chaser');
      expect(enemy.path).toEqual([]);
      expect(enemy.pathTime).toBe(0);
      expect(enemy.teleportCooldown).toBe(0);
    });
  });
});

describe('Phase2: 敵の状態機械フィールド', () => {
  it('createEnemy は patrol 状態・タイマー0で初期化する', () => {
    const e = entityFactory.createEnemy(2, 3, 0, 'chaser');
    expect(e.aiState).toBe('patrol');
    expect(e.searchTimer).toBe(0);
    expect(e.loseSightTimer).toBe(0);
  });
});

describe('通路2セル幅化', () => {
  it('生成される迷路はグリッドが難易度サイズの2倍（各セル2x2拡大）', () => {
    const g = gameStateFactory.create('NORMAL');
    expect(g.maze).toHaveLength(CONFIG.difficulties.NORMAL.size * 2);
    expect(g.maze[0]).toHaveLength(CONFIG.difficulties.NORMAL.size * 2);
  });

  it('プレイヤーの初期位置は通路上にある', () => {
    const g = gameStateFactory.create('NORMAL');
    const cx = Math.floor(g.player.x);
    const cy = Math.floor(g.player.y);
    expect(g.maze[cy][cx]).toBe(0);
  });
});

describe('開始地点からの距離', () => {
  afterEach(() => { jest.restoreAllMocks(); });

  it.each(['EASY', 'NORMAL', 'HARD'] as const)(
    '%s で、どの種でも鍵は6セル・出口は12セル以上歩いた先に置かれる',
    difficulty => {
      const { minKeyDistance, minExitDistance } = CONFIG.placement;
      for (let seed = 1; seed <= 200; seed++) {
        jest.spyOn(Math, 'random').mockImplementation(createSeededRandom(seed));
        const g = gameStateFactory.create(difficulty);
        const steps = walkingDistances(g.maze, Math.floor(g.player.x), Math.floor(g.player.y));
        const keys = g.items.filter(i => i.type === 'key').map(k => steps[k.y][k.x]);

        expect(keys).toHaveLength(g.reqKeys);
        expect(Math.min(...keys)).toBeGreaterThanOrEqual(minKeyDistance);
        const exit = steps[Math.floor(g.exit.y)][Math.floor(g.exit.x)];
        expect(exit).toBeGreaterThanOrEqual(minExitDistance);
        expect(exit).toBeLessThan(Infinity);
      }
    }
  );
});

describe('隠れ場所', () => {
  it.each(['EASY', 'NORMAL', 'HARD'] as const)(
    '%s で、決まった数が通路の別々のセルに置かれ、アイテムや出口と重ならない',
    difficulty => {
      const g = gameStateFactory.create(difficulty, [], 'quiet');
      const cellOf = (e: { x: number; y: number }) => `${Math.floor(e.x)},${Math.floor(e.y)}`;
      const spots = g.hideSpots.map(cellOf);

      expect(spots).toHaveLength(CONFIG.difficulties[difficulty].hideSpots);
      expect(new Set(spots).size).toBe(spots.length);
      const occupied = [...g.items, g.exit, g.player].map(cellOf);
      expect(spots.filter(s => occupied.includes(s))).toEqual([]);
      g.hideSpots.forEach(s => expect(g.maze[Math.floor(s.y)][Math.floor(s.x)]).toBe(0));
    }
  );
});

describe('Phase2: 石と索敵の初期状態', () => {
  it('GameState は石の初期所持数・視界パラメータを難易度から引き継ぐ', () => {
    // 気配を省くと、くじ引きで「霧の夜」を引いたときに視界が変わる
    const g = gameStateFactory.create('NORMAL', [], 'quiet');
    expect(g.stones).toBe(GAME_BALANCE.stone.INITIAL_COUNT);
    expect(g.stoneProjectiles).toEqual([]);
    expect(g.sightRange).toBe(CONFIG.difficulties.NORMAL.sightRange);
    expect(g.searchDuration).toBe(CONFIG.difficulties.NORMAL.searchDuration);
  });

  it('霧の夜は、影が見つける距離が縮む', () => {
    const g = gameStateFactory.create('NORMAL', [], 'fog');
    expect(g.sightRange).toBeCloseTo(CONFIG.difficulties.NORMAL.sightRange * OMENS.fog.sight);
  });

  it('小石アイテムが難易度定義の個数だけ配置される', () => {
    const g = gameStateFactory.create('NORMAL');
    const stones = g.items.filter(i => i.type === 'stone');
    expect(stones).toHaveLength(CONFIG.difficulties.NORMAL.stonePickups);
  });

  it('敵速度はプレイヤー速度の MAX_SPEED_RATIO 以下', () => {
    for (const d of ['EASY', 'NORMAL', 'HARD'] as const) {
      expect(CONFIG.difficulties[d].enemySpeed).toBeLessThanOrEqual(
        GAME_BALANCE.player.MOVE_SPEED * GAME_BALANCE.enemy.MAX_SPEED_RATIO
      );
    }
  });
});

describe('開始時の向き', () => {
  afterEach(() => { jest.restoreAllMocks(); });

  it.each(['EASY', 'NORMAL', 'HARD'] as const)('%s で、どの種でも正面2セル以内に壁が無い', difficulty => {
    for (let seed = 1; seed <= 200; seed++) {
      jest.spyOn(Math, 'random').mockImplementation(createSeededRandom(seed));
      const { maze, player } = gameStateFactory.create(difficulty);
      const ahead = [1, 2].map(n =>
        mazeService.isWalkable(maze, player.x + Math.cos(player.angle) * n, player.y + Math.sin(player.angle) * n)
      );
      expect(ahead).toEqual([true, true]);
    }
  });
});

describe('第一章の配置', () => {
  afterEach(() => jest.restoreAllMocks());

  const createWith = (seed: number, difficulty: 'EASY' | 'NORMAL' | 'HARD', readNotes?: number[]) => {
    jest.spyOn(Math, 'random').mockImplementation(createSeededRandom(seed));
    return gameStateFactory.create(difficulty, readNotes);
  };
  const seeds = Array.from({ length: 40 }, (_, i) => i + 1);

  test.each(['EASY', 'NORMAL', 'HARD'] as const)('%s は、広間の外から始まり、出口は壁に面している', difficulty => {
    seeds.forEach(seed => {
      const g = createWith(seed, difficulty);
      expect(isInHall(g.hall!, g.player.x, g.player.y)).toBe(false);
      expect(wallSides(g.maze, { x: Math.floor(g.exit.x), y: Math.floor(g.exit.y) })).not.toEqual([]);
    });
  });

  test('読んでいない手記を2枚置き、ほかの物とも隠れ場所とも重ならない', () => {
    seeds.forEach(seed => {
      const g = createWith(seed, 'NORMAL', [0, 1]);
      expect(g.notes.map(n => n.id)).toEqual([2, 3]);
      const cell = (p: { x: number; y: number }) => `${Math.floor(p.x)},${Math.floor(p.y)}`;
      const taken = [...g.items, ...g.hideSpots, g.exit, g.player].map(cell);
      g.notes.forEach(n => expect(taken).not.toContain(cell(n)));
    });
  });

  test('全部読んだ人の迷宮には、手記を置かない', () => {
    expect(createWith(1, 'EASY', [0, 1, 2, 3, 4, 5]).notes).toEqual([]);
  });
});
