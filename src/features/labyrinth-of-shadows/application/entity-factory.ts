import { CONFIG } from '../domain/config';
import type { Difficulty, EntityType, EnemyType, Player, Enemy, Item, Entity, GameState } from '../domain/types';
import { blockHideSpots, chooseHideSpots, findCellsNearCorner } from '../domain/services/hide-spot';
import { findOpenAngle } from '../domain/services/facing';
import { manhattan } from '../domain/services/geometry';
import { walkingDistances } from '../domain/services/pathfinding';
import { mazeService } from '../domain/services/maze-service';
import { carveHall, isInHall } from '../domain/services/hall';
import { chooseNoteCells, chooseNoteIds } from '../domain/services/journal';
import { wallSides } from '../domain/services/wall-side';
import { GAME_BALANCE } from '../domain/constants';
import { CONTENT } from '../domain/content';
import { drawOmen, OMENS, type OmenId } from '../domain/omens';
import { drawBoxContent, shuffleTools } from '../domain/services/tools';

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
  /**
   * readNotes: これまでに読んだ手記の番号。まだ読んでいないものを置く
   * omenId: 今夜の気配。省くと引く
   */
  create(
    difficulty: Difficulty,
    readNotes: readonly number[] = [],
    omenId: OmenId = drawOmen(difficulty, Math.random)
  ): GameState {
    const cfg = CONFIG.difficulties[difficulty];
    const omen = OMENS[omenId];
    const [startTool, ...otherTools] = shuffleTools(Math.random);
    // 通路を2セル幅にする（1セル幅では敵・罠の回避が構造的に不可能なため）。
    // 論理迷路を生成してから均一2倍拡大することで連結性と各種処理の互換を保つ
    const baseMaze = difficulty === 'HARD' && Math.random() < 0.5
      ? mazeService.createPrim(cfg.size, Math.random)
      : mazeService.create(cfg.size, Math.random);
    const { maze, hall } = carveHall(mazeService.expand(baseMaze, CONFIG.mazeScale), cfg.size, CONFIG.mazeScale);
    const cells = mazeService.getEmptyCells(maze, Math.random);

    // 広間は途中で出会う見せ場なので、広間の中からは始めない
    const [playerCell] = cells.splice(cells.findIndex(c => !isInHall(hall, c.x, c.y)), 1);
    const distances = walkingDistances(maze, playerCell.x, playerCell.y);
    /** 開始地点から min セル以上歩く場所を count 個取り除いて返す。足りなければ遠い順に選ぶ */
    const takeFarCells = (count: number, min: number, fits: (c: Entity) => boolean = () => true) => {
      const walk = (c: Entity) => distances[c.y][c.x];
      const far = cells.filter(c => walk(c) >= min && fits(c));
      const picked = (far.length >= count ? far : [...cells].sort((a, b) => walk(b) - walk(a))).slice(0, count);
      picked.forEach(c => cells.splice(cells.indexOf(c), 1));
      return picked;
    };
    // 出口は壁に付いた扉なので、壁に面したセルに置く
    const [exitCell] = takeFarCells(1, CONFIG.placement.minExitDistance, c => wallSides(maze, c).length > 0);

    const hasCornerNearby = findCellsNearCorner(maze, cells, GAME_BALANCE.hiding.REACH_LIMIT);
    const fromExit = walkingDistances(maze, exitCell.x, exitCell.y);
    const isKeyCell = (margin: number) => (c: Entity) =>
      distances[c.y][c.x] >= CONFIG.placement.minKeyDistance && fromExit[c.y][c.x] >= margin && hasCornerNearby(c);
    // 狭い迷路で足りないときは、扉からの距離だけを少しずつ譲る
    const margins = [1, 0.75, 0.5, 0].map(rate => cfg.minKeyToExit * rate);
    const margin = margins.find(m => cells.filter(isKeyCell(m)).length >= cfg.keys) ?? 0;
    const keyCells = takeFarCells(cfg.keys, CONFIG.placement.minKeyDistance, isKeyCell(margin));
    // 鍵の近くの隅を薬や罠に取られないよう、隠れ場所をほかの物より先に決める
    const hideSpots = chooseHideSpots({
      maze, candidates: cells, count: cfg.hideSpots + omen.spots, keys: keyCells, start: playerCell,
    });
    const isHideSpot = (c: Entity) => hideSpots.some(s => Math.floor(s.x) === c.x && Math.floor(s.y) === c.y);
    cells.splice(0, cells.length, ...cells.filter(c => !isHideSpot(c)));

    // 先にアイテムを配置済みセルとして cells から取り除く
    const items: Item[] = [
      ...keyCells.map(c => entityFactory.createItem(c.x, c.y, 'key')),
      ...takeFarCells(cfg.boxes + omen.boxes, CONFIG.placement.minTrapDistance)
        .map(c => ({ ...entityFactory.createItem(c.x, c.y, 'trap'), content: drawBoxContent(omen.trapRate, Math.random) })),
      ...cells.splice(0, cfg.heals).map(c => entityFactory.createItem(c.x, c.y, 'heal')),
      ...cells.splice(0, cfg.tools + omen.tools)
        .map((c, i) => entityFactory.createItem(c.x, c.y, otherTools[i % otherTools.length])),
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

    const noteIds = chooseNoteIds(readNotes);
    const noteCells = chooseNoteCells({
      maze, candidates: [...farCells, ...nearCells], start: playerCell, count: noteIds.length,
    });

    return {
      maze,
      hall,
      notes: noteCells.map((c, i) => ({ id: noteIds[i], x: c.x, y: c.y, got: false })),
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
      escaping: false,
      hideSpotIntroduced: false,
      energy: 100,
      invince: 0,
      sprinting: false,
      speedBoost: 0,
      eSpeed: cfg.enemySpeed,
      gTime: 0,
      lastT: performance.now(),
      timers: { footstep: 0, enemySound: 0, heartbeat: 0 },
      msg: `🌙 ${omen.name}\n${omen.text}\n${CONTENT.items[startTool].emoji} ${CONTENT.items[startTool].name}（E）\n${CONTENT.tools[startTool]}`,
      msgTimer: GAME_BALANCE.timing.OMEN_MESSAGE_DURATION,
      score: 0,
      stats: { spotted: 0, hits: 0, stonesUsed: 0, evaded: 0, toolsUsed: 0 },
      combo: 0,
      lastKeyTime: 0,
      explored: { [`${playerCell.x},${playerCell.y}`]: true },
      stones: GAME_BALANCE.stone.INITIAL_COUNT,
      tool: startTool,
      placed: [],
      omen: omenId,
      enemyRevealTimer: 0,
      stoneProjectiles: [],
      sightRange: cfg.sightRange * omen.sight,
      searchDuration: cfg.searchDuration,
    };
  },
};
