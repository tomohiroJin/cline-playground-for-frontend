/**
 * 敵配置ロジック
 */
import { GAME_BALANCE } from '../../domain/config/game-balance';
import { getAlarmReduction } from '../../domain/services/insight-service';
import { Player } from '../../domain/types/player';
import { canMove } from '../../domain/services/collision-service';
import { manhattanDistance } from '../../domain/services/geometry-service';
import { Enemy, EnemyState, EnemyType, EnemyTypeValue } from '../../domain/types/enemy';
import { Wall } from '../../domain/types/gimmicks';
import { GameMap, Position, Room, TileType } from '../../domain/types/world';
import { StageConfig } from '../../domain/types/stage';
import {
  createBoss,
  createChargeEnemy,
  createSpecimenEnemy,
  createPatrolEnemy,
  createRangedEnemy,
  createMiniBoss,
  createMegaBoss,
} from '../../domain/entities/enemy';
import { IdGenerator } from '../../domain/ports/id-generator';
import { RandomProvider } from '../../domain/ports/random-provider';

const SPAWN_CONFIG = {
  total: 25,
  patrol: 10,
  charge: 6,
  ranged: 5,
  specimen: 4,
} as const;

const MAX_PER_ROOM = 4;

const isPositionInRoom = (room: Room, position: Position): boolean => {
  const { x, y, width, height } = room.rect;
  return position.x >= x && position.x < x + width && position.y >= y && position.y < y + height;
};

const pickLargestRoom = (rooms: Room[]): Room | undefined => {
  if (rooms.length === 0) return undefined;
  return rooms.reduce((largest, room) => {
    const area = room.rect.width * room.rect.height;
    const largestArea = largest.rect.width * largest.rect.height;
    return area > largestArea ? room : largest;
  }, rooms[0]);
};

const pickRoomByPosition = (rooms: Room[], position: Position): Room | undefined => {
  return rooms.find(room => isPositionInRoom(room, position));
};

export const getSpawnPositionsForRoom = (
  room: Room,
  count: number,
  excluded: Position[],
  random: RandomProvider
): Position[] => {
  const roomTiles = room.tiles ?? [];
  const filtered = roomTiles.filter(tile =>
    !excluded.some(pos => pos.x === tile.x && pos.y === tile.y)
  );
  const shuffled = random.shuffle(filtered);
  return shuffled.slice(0, Math.min(count, shuffled.length));
};

export const distributeEnemyTypes = (
  random: RandomProvider,
  config?: { patrol: number; charge: number; ranged: number; specimen: number }
): EnemyTypeValue[] => {
  const c = config ?? SPAWN_CONFIG;
  const types: EnemyTypeValue[] = [];
  for (let i = 0; i < c.patrol; i++) types.push(EnemyType.PATROL);
  for (let i = 0; i < c.charge; i++) types.push(EnemyType.CHARGE);
  for (let i = 0; i < c.ranged; i++) types.push(EnemyType.RANGED);
  for (let i = 0; i < c.specimen; i++) types.push(EnemyType.SPECIMEN);
  return random.shuffle(types);
};

/** 巡回型が往路で通るマスの数（初期位置を含む。上限は含まない） */
const PATROL_LENGTH = { min: 4, maxExclusive: 9 } as const;

const PATROL_DIRECTIONS: readonly Position[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

/**
 * 部屋の床の上に、初期位置からまっすぐ進んで戻る巡回経路を作る
 *
 * 決めた長さまで進めない向きは避け、どの向きも足りなければいちばん長く進める向きを使う。
 * 経路は1周分で、最後のマスの次は最初のマスへ戻る。動けるマスが無ければ undefined を返す。
 */
const createPatrolPath = (room: Room, origin: Position, random: RandomProvider): Position[] | undefined => {
  const floor = new Set((room.tiles ?? []).map(tile => `${tile.x},${tile.y}`));
  const length = random.randomInt(PATROL_LENGTH.min, PATROL_LENGTH.maxExclusive);

  let outward: Position[] = [];
  for (const direction of random.shuffle(PATROL_DIRECTIONS)) {
    const line = [origin];
    while (line.length < length) {
      const last = line[line.length - 1];
      const next = { x: last.x + direction.x, y: last.y + direction.y };
      if (!floor.has(`${next.x},${next.y}`)) break;
      line.push(next);
    }
    if (line.length > outward.length) outward = line;
    if (outward.length === length) break;
  }

  if (outward.length < 2) return undefined;
  return [...outward, ...outward.slice(1, -1).reverse()];
};

/** 部屋に置く雑魚敵を作る（巡回型には、その部屋の巡回経路を持たせる） */
const createRoomEnemy = (
  type: EnemyTypeValue,
  room: Room,
  position: Position,
  idGenerator: IdGenerator,
  random: RandomProvider
): Enemy => {
  const enemy = createEnemyByType(type, position.x, position.y, idGenerator);
  if (type !== EnemyType.PATROL) return enemy;
  return { ...enemy, patrolPath: createPatrolPath(room, position, random) };
};

const getRoomSpawnCount = (room: Room): number => {
  const area = room.rect.width * room.rect.height;
  if (area >= 80) return 4;
  if (area >= 48) return 3;
  if (area >= 36) return 2;
  return 1;
};

/**
 * 敵にスケーリング倍率を適用する
 * @param enemy 敵
 * @param scaling スケーリング倍率
 * @returns スケーリング適用後の敵
 */
export const applyScaling = (
  enemy: Enemy,
  scaling: { hp: number; damage: number; speed: number }
): Enemy => {
  const scaledHp = Math.ceil(enemy.hp * scaling.hp);
  const scaledDamage = Math.floor(enemy.damage * scaling.damage);
  const scaledSpeed = enemy.speed * scaling.speed;
  return {
    ...enemy,
    hp: scaledHp,
    maxHp: scaledHp,
    damage: scaledDamage,
    speed: scaledSpeed,
  };
};

/**
 * 敵タイプに応じた敵を生成する
 */
const createEnemyByType = (type: EnemyTypeValue, x: number, y: number, idGenerator: IdGenerator): Enemy => {
  switch (type) {
    case EnemyType.PATROL:
      return createPatrolEnemy(x, y, idGenerator);
    case EnemyType.CHARGE:
      return createChargeEnemy(x, y, idGenerator);
    case EnemyType.RANGED:
      return createRangedEnemy(x, y, idGenerator);
    case EnemyType.MINI_BOSS:
      return createMiniBoss(x, y, idGenerator);
    case EnemyType.MEGA_BOSS:
      return createMegaBoss(x, y, idGenerator);
    case EnemyType.BOSS:
      return createBoss(x, y, idGenerator);
    case EnemyType.SPECIMEN:
    default:
      return createSpecimenEnemy(x, y, idGenerator);
  }
};

/**
 * 既存の spawnEnemies（後方互換性維持）
 */
export const spawnEnemies = (
  rooms: Room[],
  startPos: Position,
  goalPos: Position,
  idGenerator: IdGenerator,
  random: RandomProvider
): Enemy[] => {
  if (rooms.length === 0) return [];

  const startRoom = pickRoomByPosition(rooms, startPos);
  const goalRoom = pickRoomByPosition(rooms, goalPos) ?? pickLargestRoom(rooms);

  const spawnRooms = rooms.filter(room => room !== startRoom && room !== goalRoom);
  const enemyTypes = distributeEnemyTypes(random);
  const enemies: Enemy[] = [];
  const usedPositions: Position[] = [startPos, goalPos];

  for (const room of spawnRooms) {
    if (enemyTypes.length === 0) break;
    const spawnCount = Math.min(getRoomSpawnCount(room), MAX_PER_ROOM, enemyTypes.length);
    const positions = getSpawnPositionsForRoom(room, spawnCount, usedPositions, random);

    for (const position of positions) {
      const type = enemyTypes.shift();
      if (!type) break;
      const enemy = createRoomEnemy(type, room, position, idGenerator, random);
      enemies.push(enemy);
      usedPositions.push(position);
    }
  }

  if (goalRoom) {
    const bossPosition =
      getSpawnPositionsForRoom(goalRoom, 1, usedPositions, random)[0] ?? goalRoom.center;
    enemies.push(createBoss(bossPosition.x, bossPosition.y, idGenerator));
  }

  return enemies;
};

/**
 * StageConfig に基づいて敵を配置する（5ステージ制対応）
 * @param rooms 部屋リスト
 * @param startPos スタート位置
 * @param goalPos ゴール位置
 * @param stageConfig ステージ設定
 * @returns 配置された敵の配列
 */
export const spawnEnemiesForStage = (
  rooms: Room[],
  startPos: Position,
  goalPos: Position,
  stageConfig: StageConfig,
  idGenerator: IdGenerator,
  random: RandomProvider
): Enemy[] => {
  if (rooms.length === 0) return [];

  const startRoom = pickRoomByPosition(rooms, startPos);
  const goalRoom = pickRoomByPosition(rooms, goalPos) ?? pickLargestRoom(rooms);

  // 通常の雑魚敵をスポーン（ゴール部屋とスタート部屋を除外）
  const spawnRooms = rooms.filter(room => room !== startRoom && room !== goalRoom);
  const enemyTypes = distributeEnemyTypes(random, stageConfig.enemies);
  const enemies: Enemy[] = [];
  const usedPositions: Position[] = [startPos, goalPos];

  for (const room of spawnRooms) {
    if (enemyTypes.length === 0) break;
    const spawnCount = Math.min(getRoomSpawnCount(room), MAX_PER_ROOM, enemyTypes.length);
    const positions = getSpawnPositionsForRoom(room, spawnCount, usedPositions, random);

    for (const position of positions) {
      const type = enemyTypes.shift();
      if (!type) break;
      let enemy = createRoomEnemy(type, room, position, idGenerator, random);
      enemy = applyScaling(enemy, stageConfig.scaling);
      enemies.push(enemy);
      usedPositions.push(position);
    }
  }

  // ミニボスをゴール部屋以外のランダムな部屋に配置
  if (stageConfig.enemies.miniBoss > 0) {
    const miniBossRooms = random.shuffle(spawnRooms.filter(room =>
      !usedPositions.every(pos => isPositionInRoom(room, pos))
    ));
    let placedMiniBoss = 0;
    for (const room of miniBossRooms) {
      if (placedMiniBoss >= stageConfig.enemies.miniBoss) break;
      const positions = getSpawnPositionsForRoom(room, 1, usedPositions, random);
      if (positions.length === 0) continue;
      let miniBoss = createMiniBoss(positions[0].x, positions[0].y, idGenerator);
      miniBoss = applyScaling(miniBoss, stageConfig.scaling);
      enemies.push(miniBoss);
      usedPositions.push(positions[0]);
      placedMiniBoss++;
    }
  }

  // ボスまたはメガボスをゴール部屋に配置
  if (goalRoom) {
    const bossScaling = { ...stageConfig.scaling, hp: stageConfig.scaling.bossHp };
    const bossPosition =
      getSpawnPositionsForRoom(goalRoom, 1, usedPositions, random)[0] ?? goalRoom.center;
    const createGuardian = stageConfig.bossType === 'mega_boss' ? createMegaBoss : createBoss;
    enemies.push({
      ...applyScaling(createGuardian(bossPosition.x, bossPosition.y, idGenerator), bossScaling),
      windupPattern: stageConfig.guardian.windupPattern,
    });
  }

  return enemies;
};

/** 警報で敵を出すのに要る状態 */
interface ReinforcementInput {
  player: Player;
  enemies: readonly Enemy[];
  map: GameMap;
  walls: Wall[];
  stageConfig: StageConfig;
  currentTime: number;
  random: RandomProvider;
  idGenerator: IdGenerator;
}

/** プレイヤーの所まで歩いて来られる床を、歩く距離が近い順に集める */
const collectWalkableTiles = (origin: Position, maxDistance: number, map: GameMap, walls: Wall[]): Position[] => {
  const seen = new Set([`${origin.x},${origin.y}`]);
  const found: Position[] = [];
  let front: Position[] = [{ x: origin.x, y: origin.y }];
  for (let distance = 1; distance <= maxDistance; distance++) {
    front = front.flatMap(from => PATROL_DIRECTIONS.map(step => ({ x: from.x + step.x, y: from.y + step.y }))).filter(({ x, y }) => {
      const key = `${x},${y}`;
      if (seen.has(key) || !canMove(map, x, y, walls)) return false;
      seen.add(key);
      return true;
    });
    found.push(...front);
  }
  return found.filter(({ x, y }) => map[y][x] === TileType.FLOOR);
};

/**
 * 調査の警報で現れる敵を作る
 *
 * プレイヤーから離れた床に出し、しばらくは動きも攻撃もさせない（現れた瞬間に当てられるのを防ぐ）。
 */
export const spawnReinforcements = ({
  player, enemies, map, walls, stageConfig, currentTime, random, idGenerator,
}: ReinforcementInput): Enemy[] => {
  const { reinforcementMinDistance, reinforcementMaxDistance, reinforcementDelayMs } = GAME_BALANCE.survey;
  const { min, max, types } = stageConfig.survey.reinforcements;
  const count = Math.max(1, random.randomInt(min, max + 1) - getAlarmReduction(player));
  const tiles = collectWalkableTiles(player, reinforcementMaxDistance, map, walls).filter(tile =>
    manhattanDistance(tile, player) >= reinforcementMinDistance && !enemies.some(({ x, y }) => x === tile.x && y === tile.y)
  );
  const readyAt = currentTime + reinforcementDelayMs;
  return random.shuffle(tiles).slice(0, count).map(({ x, y }) => {
    const enemy = applyScaling(createEnemyByType(random.pick(types), x, y, idGenerator), stageConfig.scaling);
    return {
      ...enemy, state: EnemyState.CHASE, lastKnownPlayerPos: { x: player.x, y: player.y }, lastSeenAt: readyAt,
      appearedAt: currentTime, attackCooldownUntil: readyAt, lastMoveAt: readyAt,
    };
  });
};

export { SPAWN_CONFIG };
