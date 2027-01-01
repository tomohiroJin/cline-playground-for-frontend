/**
 * 調査地点の配置
 */
import { RandomProvider } from '../ports/random-provider';
import { SurveyPoint, SurveyState } from '../types/survey';
import { GameMap, Position, Room, TileType } from '../types/world';
import { manhattanDistance } from './geometry-service';
import { calculateDistances } from './pathfinder-service';

export interface SurveyPlacementInput {
  rooms: readonly Room[];
  map: GameMap;
  start: Position;
  /** 調査地点を置かない部屋にあるもの（ゴール・ボス・鍵） */
  avoidedRoomsWith: readonly Position[];
  /** 重ねないもの（罠・アイテム・敵） */
  occupied: readonly Position[];
  count: number;
  /** 偽の調査地点を1つ混ぜるか */
  hasDecoy?: boolean;
}

const isInRoom = ({ rect }: Room, { x, y }: Position): boolean =>
  x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;

/** 部屋の中で、置いてあるものからいちばん離れた、歩いて届く床を選ぶ */
const pickTile = (
  room: Room, map: GameMap, occupied: readonly Position[], reachable: ReadonlyMap<string, number>, random: RandomProvider
): Position | undefined => {
  const nearby = occupied.filter(({ x, y }) =>
    x >= room.rect.x - 2 && x <= room.rect.x + room.rect.width + 1 && y >= room.rect.y - 2 && y <= room.rect.y + room.rect.height + 1
  );
  // 2マス離れていれば、罠を踏まずに隣へ立てる
  const clearance = (tile: Position) => Math.min(2, ...nearby.map(thing => manhattanDistance(tile, thing)));
  const tiles = random.shuffle(room.tiles ?? []).filter(({ x, y }) => map[y]?.[x] === TileType.FLOOR && reachable.has(`${x},${y}`));
  const best = tiles.reduce<Position | undefined>((chosen, tile) =>
    (chosen === undefined || clearance(tile) > clearance(chosen) ? tile : chosen), undefined);
  return best && clearance(best) > 0 ? best : undefined;
};

/** 調査地点を、別々の部屋に1つずつ置く（置ける部屋が足りなければ、その分だけ減る） */
export const placeSurveyPoints = (
  { rooms, map, start, avoidedRoomsWith, occupied, count, hasDecoy = false }: SurveyPlacementInput, random: RandomProvider
): SurveyPoint[] => {
  const reachable = calculateDistances(map, start);
  const avoided = [start, ...avoidedRoomsWith];
  const candidates = random.shuffle(rooms.filter(room => !avoided.some(position => isInRoom(room, position))));
  return candidates
    .flatMap(room => pickTile(room, map, occupied, reachable, random) ?? [])
    .slice(0, count + (hasDecoy ? 1 : 0))
    .map(({ x, y }, i) => ({ id: `survey-${i + 1}`, x, y, progress: 0, state: SurveyState.UNTOUCHED, ...(i >= count && { isDecoy: true }) }));
};
