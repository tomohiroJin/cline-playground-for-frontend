import { CONFIG } from '../domain/config';
import type { Difficulty, EntityType, EnemyType, Player, Enemy, Item, Entity, GameState } from '../domain/types';
import { blockHideSpots, chooseHideSpots } from '../domain/services/hide-spot';
import { findOpenAngle } from '../domain/services/facing';
import { manhattan } from '../domain/services/geometry';
import { walkingDistances } from '../domain/services/pathfinding';
import { mazeService } from '../domain/services/maze-service';
import { GAME_BALANCE } from '../domain/constants';

// ==================== ENTITY FACTORY ====================
export const entityFactory = {
  createPlayer: (x: number, y: number): Player => ({
    x: x + 0.5,
    y: y + 0.5,
    angle: 0,
    stamina: 100,
  }),
  createEnemy: (x: number, y: number, idx: number, type: EnemyType = 'chaser'): Enemy => ({
    x: x + 0.5,
    y: y + 0.5,
    dir: Math.random() * Math.PI * 2,
    active: false,
    actTime: 4000 + idx * 2500,
    lastSeenX: -1,
    lastSeenY: -1,
    type,
    path: [],
    pathTime: 0,
    teleportCooldown: 0,
    aiState: 'patrol',
    searchTimer: 0,
    loseSightTimer: 0,
  }),
  createItem: (x: number, y: number, type: EntityType): Item => ({ x, y, type, got: false }),
  createExit: (x: number, y: number): Entity => ({ x: x + 0.5, y: y + 0.5 }),
};

// ==================== GAME STATE FACTORY ====================
export const gameStateFactory = {
  create(difficulty: Difficulty): GameState {
    const cfg = CONFIG.difficulties[difficulty];
    // 通路を2セル幅にする（1セル幅では敵・罠の回避が構造的に不可能なため）。
    // 論理迷路を生成してから均一2倍拡大することで連結性と各種処理の互換を保つ
    const baseMaze = difficulty === 'HARD' && Math.random() < 0.5
      ? mazeService.createPrim(cfg.size, Math.random)
      : mazeService.create(cfg.size, Math.random);
    const maze = mazeService.expand(baseMaze, CONFIG.mazeScale);
    const cells = mazeService.getEmptyCells(maze, Math.random);

    const playerCell = cells.shift()!;
    const distances = walkingDistances(maze, playerCell.x, playerCell.y);
    /** 開始地点から min セル以上歩く場所を count 個取り除いて返す。足りなければ遠い順に選ぶ */
    const takeFarCells = (count: number, min: number) => {
      const walk = (c: Entity) => distances[c.y][c.x];
      const far = cells.filter(c => walk(c) >= min);
      const picked = (far.length >= count ? far : [...cells].sort((a, b) => walk(b) - walk(a))).slice(0, count);
      picked.forEach(c => cells.splice(cells.indexOf(c), 1));
      return picked;
    };
    const [exitCell] = takeFarCells(1, CONFIG.placement.minExitDistance);

    // 先にアイテムを配置済みセルとして cells から取り除く
    const items: Item[] = [
      ...takeFarCells(cfg.keys, CONFIG.placement.minKeyDistance).map(c => entityFactory.createItem(c.x, c.y, 'key')),
      ...cells.splice(0, cfg.traps).map(c => entityFactory.createItem(c.x, c.y, 'trap')),
      ...cells.splice(0, cfg.heals).map(c => entityFactory.createItem(c.x, c.y, 'heal')),
      ...cells.splice(0, cfg.speeds).map(c => entityFactory.createItem(c.x, c.y, 'speed')),
      ...cells.splice(0, cfg.maps).map(c => entityFactory.createItem(c.x, c.y, 'map')),
      ...cells.splice(0, cfg.stonePickups).map(c => entityFactory.createItem(c.x, c.y, 'stone')),
    ];

    // アイテム配置済みを除いた残りセルを「プレイヤーから遠い／近い」に分割（互いに素）。
    // 敵は遠いセルから優先配置し、不足時のみ近いセルへフォールバックする。
    // farCells を items 確定後に算出することで、敵とアイテムの座標重複を防ぐ。
    const farCells: typeof cells = [];
    const nearCells: typeof cells = [];
    for (const c of cells) {
      const isFar = manhattan(c.x, c.y, playerCell.x, playerCell.y) >= CONFIG.enemy.minSpawnDist;
      (isFar ? farCells : nearCells).push(c);
    }

    // 敵タイプ別に生成
    const enemyTypes: EnemyType[] = [
      ...Array(cfg.wanderers).fill('wanderer' as EnemyType),
      ...Array(cfg.chasers).fill('chaser' as EnemyType),
      ...Array(cfg.teleporters).fill('teleporter' as EnemyType),
    ];

    const enemies: Enemy[] = enemyTypes.map((type, i) => {
      const c = farCells.shift() || nearCells.shift();
      return c ? entityFactory.createEnemy(c.x, c.y, i, type) : null;
    }).filter((e): e is Enemy => e !== null);

    // アイテム・出口・開始地点を除いた残りから選ぶ
    const hideSpots = chooseHideSpots({
      maze, candidates: cells, count: cfg.hideSpots, keys: items.filter(i => i.type === 'key'), start: playerCell,
    });

    return {
      maze,
      searchMaze: blockHideSpots(maze, hideSpots),
      items,
      enemies,
      difficulty,
      player: { ...entityFactory.createPlayer(playerCell.x, playerCell.y), angle: findOpenAngle(maze, playerCell) },
      exit: entityFactory.createExit(exitCell.x, exitCell.y),
      keys: 0,
      reqKeys: cfg.keys,
      time: cfg.time * 1000,
      lives: cfg.lives,
      maxLives: cfg.lives,
      hiding: false,
      hideSpots,
      keyCallsLeft: cfg.keyCalls,
      hideSpotIntroduced: false,
      energy: 100,
      invince: 0,
      sprinting: false,
      speedBoost: 0,
      eSpeed: cfg.enemySpeed,
      gTime: 0,
      lastT: performance.now(),
      timers: { footstep: 0, enemySound: 0, heartbeat: 0 },
      msg: null,
      msgTimer: 0,
      score: 0,
      stats: { spotted: 0, hits: 0, stonesUsed: 0 },
      combo: 0,
      lastKeyTime: 0,
      explored: { [`${playerCell.x},${playerCell.y}`]: true },
      stones: GAME_BALANCE.stone.INITIAL_COUNT,
      speedCharges: 0,
      enemyRevealTimer: 0,
      stoneProjectiles: [],
      sightRange: cfg.sightRange,
      searchDuration: cfg.searchDuration,
    };
  },
};
