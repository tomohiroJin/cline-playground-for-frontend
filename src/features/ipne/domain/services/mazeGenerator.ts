/**
 * 迷路自動生成（BSPアルゴリズム）
 */
import { GameMap, MazeConfig, Rectangle, Room, Corridor, TileType, Position } from '../types/world';
import { EnemyType, EnemyTypeValue } from '../types/enemy';
import { TrapType, TrapTypeValue } from '../types/gimmicks';
import { RandomProvider } from '../ports/RandomProvider';

/** BSP木のノード */
interface BSPNode {
  rect: Rectangle;
  room?: Room;
  left?: BSPNode;
  right?: BSPNode;
}

/** 迷路生成結果 */
export interface MazeResult {
  grid: GameMap;
  rooms: Room[];
}

/**
 * 迷路を自動生成する
 */
export function generateMaze(config: MazeConfig, random: RandomProvider): MazeResult {
  // 初期グリッド（全て壁）
  const grid: GameMap = Array.from({ length: config.height }, () =>
    Array(config.width).fill(TileType.WALL)
  );

  // BSP分割で空間を分割
  const rootRect: Rectangle = {
    x: 1,
    y: 1,
    width: config.width - 2,
    height: config.height - 2,
  };
  const root = splitSpace(rootRect, 0, config.maxDepth, config.minRoomSize, random);

  // 各リーフノードに部屋を生成
  const rooms: Room[] = [];
  const corridors: Corridor[] = [];
  generateRooms(root, config, rooms, random);

  // 部屋を接続
  connectRooms(root, config, corridors, random);

  // グリッドに描画
  drawRooms(grid, rooms);
  drawCorridors(grid, corridors, config.corridorWidth);

  // ループを追加（探索の幅を広げる）
  addLoops(grid, rooms, config.loopCount, config.corridorWidth, random);

  // 各部屋にtilesを追加（部屋内の床タイル座標リスト）
  for (const room of rooms) {
    room.tiles = [];
    const { x, y, width, height } = room.rect;
    for (let dy = 0; dy < height; dy++) {
      for (let dx = 0; dx < width; dx++) {
        room.tiles.push({ x: x + dx, y: y + dy });
      }
    }
  }

  return { grid, rooms };
}

/**
 * 空間をBSP分割する
 */
function splitSpace(rect: Rectangle, depth: number, maxDepth: number, minSize: number, random: RandomProvider): BSPNode {
  const node: BSPNode = { rect };

  // 分割終了条件
  if (depth >= maxDepth || !canSplit(rect, minSize)) {
    return node;
  }

  // 分割方向を決定（横長なら縦分割、縦長なら横分割の傾向）
  const horizontal = rect.width > rect.height ? random.random() > 0.3 : random.random() > 0.7;

  const { left, right } = split(rect, horizontal, minSize, random);

  if (left && right) {
    node.left = splitSpace(left, depth + 1, maxDepth, minSize, random);
    node.right = splitSpace(right, depth + 1, maxDepth, minSize, random);
  }

  return node;
}

/**
 * 分割可能かチェック
 */
function canSplit(rect: Rectangle, minSize: number): boolean {
  return rect.width >= minSize * 2 + 2 && rect.height >= minSize * 2 + 2;
}

/**
 * 矩形を分割
 */
function split(
  rect: Rectangle,
  horizontal: boolean,
  minSize: number,
  random: RandomProvider
): { left: Rectangle | null; right: Rectangle | null } {
  if (horizontal) {
    // 横分割（上下に分ける）
    const minY = rect.y + minSize;
    const maxY = rect.y + rect.height - minSize;
    if (minY >= maxY) return { left: null, right: null };

    const splitY = random.randomInt(minY, maxY);
    return {
      left: { x: rect.x, y: rect.y, width: rect.width, height: splitY - rect.y },
      right: {
        x: rect.x,
        y: splitY,
        width: rect.width,
        height: rect.y + rect.height - splitY,
      },
    };
  } else {
    // 縦分割（左右に分ける）
    const minX = rect.x + minSize;
    const maxX = rect.x + rect.width - minSize;
    if (minX >= maxX) return { left: null, right: null };

    const splitX = random.randomInt(minX, maxX);
    return {
      left: { x: rect.x, y: rect.y, width: splitX - rect.x, height: rect.height },
      right: {
        x: splitX,
        y: rect.y,
        width: rect.x + rect.width - splitX,
        height: rect.height,
      },
    };
  }
}

/**
 * リーフノードに部屋を生成
 */
function generateRooms(node: BSPNode, config: MazeConfig, rooms: Room[], random: RandomProvider): void {
  if (node.left) {
    generateRooms(node.left, config, rooms, random);
  }
  if (node.right) {
    generateRooms(node.right, config, rooms, random);
  }

  // リーフノードの場合、部屋を作成
  if (!node.left && !node.right) {
    const room = createRoom(node.rect, config, random);
    node.room = room;
    rooms.push(room);
  }
}

/**
 * 矩形内に部屋を作成
 */
function createRoom(rect: Rectangle, config: MazeConfig, random: RandomProvider): Room {
  const { minRoomSize, maxRoomSize } = config;

  const maxW = Math.min(rect.width - 2, maxRoomSize);
  const maxH = Math.min(rect.height - 2, maxRoomSize);
  const minW = Math.min(rect.width - 2, minRoomSize);
  const minH = Math.min(rect.height - 2, minRoomSize);

  const w = random.randomInt(minW, maxW + 1);
  const h = random.randomInt(minH, maxH + 1);

  const x = rect.x + random.randomInt(0, rect.width - w);
  const y = rect.y + random.randomInt(0, rect.height - h);

  const roomRect: Rectangle = { x, y, width: w, height: h };
  const center = {
    x: Math.floor(x + w / 2),
    y: Math.floor(y + h / 2),
  };

  return { rect: roomRect, center };
}

/**
 * 部屋同士を通路で接続
 */
function connectRooms(node: BSPNode, config: MazeConfig, corridors: Corridor[], random: RandomProvider): void {
  if (node.left) {
    connectRooms(node.left, config, corridors, random);
  }
  if (node.right) {
    connectRooms(node.right, config, corridors, random);
  }

  // 左右の子ノードがあれば、それらを接続
  if (node.left && node.right) {
    const leftRoom = getRandomRoom(node.left, random);
    const rightRoom = getRandomRoom(node.right, random);

    if (leftRoom && rightRoom) {
      const corridor = createCorridor(leftRoom.center, rightRoom.center, random);
      corridors.push(corridor);
    }
  }
}

/**
 * ノードからランダムに部屋を取得
 */
function getRandomRoom(node: BSPNode, random: RandomProvider): Room | null {
  if (node.room) {
    return node.room;
  }

  const rooms: Room[] = [];
  collectRooms(node, rooms);

  return rooms.length > 0 ? random.pick(rooms) : null;
}

/**
 * ノードから全ての部屋を収集
 */
function collectRooms(node: BSPNode, rooms: Room[]): void {
  if (node.room) {
    rooms.push(node.room);
  }
  if (node.left) {
    collectRooms(node.left, rooms);
  }
  if (node.right) {
    collectRooms(node.right, rooms);
  }
}

/**
 * L字型通路を作成
 */
function createCorridor(start: { x: number; y: number }, end: { x: number; y: number }, random: RandomProvider): Corridor {
  // 横→縦 or 縦→横 をランダムに選択
  const horizontal = random.random() > 0.5;
  return { start, end, horizontal };
}

/**
 * 部屋をグリッドに描画
 */
function drawRooms(grid: GameMap, rooms: Room[]): void {
  for (const room of rooms) {
    const { x, y, width, height } = room.rect;
    for (let dy = 0; dy < height; dy++) {
      for (let dx = 0; dx < width; dx++) {
        const gx = x + dx;
        const gy = y + dy;
        if (gy >= 0 && gy < grid.length && gx >= 0 && gx < grid[0].length) {
          grid[gy][gx] = TileType.FLOOR;
        }
      }
    }
  }
}

/**
 * 通路をグリッドに描画
 */
function drawCorridors(grid: GameMap, corridors: Corridor[], width: number): void {
  for (const corridor of corridors) {
    const { start, end, horizontal } = corridor;

    if (horizontal) {
      // 横→縦
      drawHorizontalLine(grid, start.x, end.x, start.y, width);
      drawVerticalLine(grid, end.x, start.y, end.y, width);
    } else {
      // 縦→横
      drawVerticalLine(grid, start.x, start.y, end.y, width);
      drawHorizontalLine(grid, start.x, end.x, end.y, width);
    }
  }
}

/**
 * 水平線を描画
 */
function drawHorizontalLine(grid: GameMap, x1: number, x2: number, y: number, width: number): void {
  const startX = Math.min(x1, x2);
  const endX = Math.max(x1, x2);
  const offset = Math.floor(width / 2);

  for (let x = startX; x <= endX; x++) {
    for (let dy = -offset; dy <= offset; dy++) {
      const gy = y + dy;
      if (gy >= 0 && gy < grid.length && x >= 0 && x < grid[0].length) {
        grid[gy][x] = TileType.FLOOR;
      }
    }
  }
}

/**
 * 垂直線を描画
 */
function drawVerticalLine(grid: GameMap, x: number, y1: number, y2: number, width: number): void {
  const startY = Math.min(y1, y2);
  const endY = Math.max(y1, y2);
  const offset = Math.floor(width / 2);

  for (let y = startY; y <= endY; y++) {
    for (let dx = -offset; dx <= offset; dx++) {
      const gx = x + dx;
      if (y >= 0 && y < grid.length && gx >= 0 && gx < grid[0].length) {
        grid[y][gx] = TileType.FLOOR;
      }
    }
  }
}

/**
 * ループを追加（ランダムに部屋を接続）
 */
function addLoops(grid: GameMap, rooms: Room[], loopCount: number, corridorWidth: number, random: RandomProvider): void {
  for (let i = 0; i < loopCount; i++) {
    if (rooms.length < 2) break;

    const room1 = random.pick(rooms);
    const room2 = random.pick(rooms);

    if (room1 !== room2) {
      const corridor = createCorridor(room1.center, room2.center, random);
      drawCorridors(grid, [corridor], corridorWidth);
    }
  }
}

// ===== MVP4 生成安定化機能 =====

/** セーフゾーン半径（スタート地点からの距離） */
export const SAFE_ZONE_RADIUS = 3;

/** 最大生成リトライ回数 */
export const MAX_GENERATION_RETRIES = 5;

/** 危険な敵タイプ（初手で遭遇させない） */
export const DANGEROUS_ENEMIES: EnemyTypeValue[] = [
  EnemyType.CHARGE,
  EnemyType.RANGED,
  EnemyType.BOSS,
];

/** 危険な罠タイプ（初手で遭遇させない） */
export const DANGEROUS_TRAPS: TrapTypeValue[] = [
  TrapType.DAMAGE,
  TrapType.TELEPORT,
];

/**
 * 指定座標がセーフゾーン内かを判定する
 * @param x 対象X座標
 * @param y 対象Y座標
 * @param startX スタート地点X
 * @param startY スタート地点Y
 * @param radius セーフゾーン半径
 * @returns セーフゾーン内の場合true
 */
export function isInSafeZone(
  x: number,
  y: number,
  startX: number,
  startY: number,
  radius: number = SAFE_ZONE_RADIUS
): boolean {
  const dx = Math.abs(x - startX);
  const dy = Math.abs(y - startY);
  return dx <= radius && dy <= radius;
}

/**
 * 敵配置を検証する
 * @param enemies 敵配置リスト
 * @param startX スタート地点X
 * @param startY スタート地点Y
 * @returns 検証結果（問題のある敵配置のリスト）
 */
export function validateEnemyPlacement(
  enemies: { type: EnemyTypeValue; x: number; y: number }[],
  startX: number,
  startY: number
): { type: EnemyTypeValue; x: number; y: number }[] {
  return enemies.filter(enemy => {
    // 危険な敵がセーフゾーン内にいる場合は問題
    if (DANGEROUS_ENEMIES.includes(enemy.type)) {
      return isInSafeZone(enemy.x, enemy.y, startX, startY);
    }
    return false;
  });
}

/**
 * 罠配置を検証する
 * @param traps 罠配置リスト
 * @param startX スタート地点X
 * @param startY スタート地点Y
 * @returns 検証結果（問題のある罠配置のリスト）
 */
export function validateTrapPlacement(
  traps: { type: TrapTypeValue; x: number; y: number }[],
  startX: number,
  startY: number
): { type: TrapTypeValue; x: number; y: number }[] {
  return traps.filter(trap => {
    // 危険な罠がセーフゾーン内にある場合は問題
    if (DANGEROUS_TRAPS.includes(trap.type)) {
      return isInSafeZone(trap.x, trap.y, startX, startY);
    }
    return false;
  });
}

/** 検証結果 */
export interface ValidationResult {
  isValid: boolean;
  invalidEnemies: { type: EnemyTypeValue; x: number; y: number }[];
  invalidTraps: { type: TrapTypeValue; x: number; y: number }[];
}

/**
 * 生成物を包括的に検証する
 * @param enemies 敵配置リスト
 * @param traps 罠配置リスト
 * @param startX スタート地点X
 * @param startY スタート地点Y
 * @returns 検証結果
 */
export function validateGeneration(
  enemies: { type: EnemyTypeValue; x: number; y: number }[],
  traps: { type: TrapTypeValue; x: number; y: number }[],
  startX: number,
  startY: number
): ValidationResult {
  const invalidEnemies = validateEnemyPlacement(enemies, startX, startY);
  const invalidTraps = validateTrapPlacement(traps, startX, startY);

  return {
    isValid: invalidEnemies.length === 0 && invalidTraps.length === 0,
    invalidEnemies,
    invalidTraps,
  };
}

/**
 * セーフゾーン外の位置を取得する
 * @param positions 候補位置リスト
 * @param startX スタート地点X
 * @param startY スタート地点Y
 * @returns セーフゾーン外の位置リスト
 */
export function getPositionsOutsideSafeZone(
  positions: Position[],
  startX: number,
  startY: number
): Position[] {
  return positions.filter(pos => !isInSafeZone(pos.x, pos.y, startX, startY));
}

/**
 * 安全な迷路生成を試行する
 * @param config 迷路設定
 * @param maxRetries 最大リトライ回数
 * @returns 生成結果（失敗時はnull）
 */
export function generateSafeMaze(
  config: MazeConfig,
  random: RandomProvider,
  maxRetries: number = MAX_GENERATION_RETRIES
): MazeResult | null {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const result = generateMaze(config, random);

    // 最低限の部屋が生成されていれば成功
    if (result.rooms.length >= 2) {
      return result;
    }
  }

  // 全リトライ失敗時
  return null;
}
