/**
 * 調査地点の配置のテスト
 */
import { SeededRandomProvider } from '../../__tests__/helpers/scenario-helpers';
import { getStageConfig } from '../config/stage-config';
import { StageNumber } from '../types/stage';
import { Position, Room } from '../types/world';
import { findGoalPosition, findStartPosition } from './goal-service';
import { createMapWithRooms } from './map-service';
import { calculateDistances } from './pathfinder-service';
import { placeSurveyPoints } from './survey-placement';

const isInRoom = ({ rect }: Room, { x, y }: Position) =>
  x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;

const place = (stage: StageNumber, seed: number) => {
  const random = new SeededRandomProvider(seed);
  const { map, rooms } = createMapWithRooms(getStageConfig(stage).maze, random);
  const start = findStartPosition(map) as Position;
  const goal = findGoalPosition(map) as Position;
  const key = rooms[Math.floor(rooms.length / 2)].center;
  const points = placeSurveyPoints({ rooms, map, start, avoidedRoomsWith: [goal, key], occupied: [], count: 3 }, random);
  return { map, rooms, start, goal, key, points };
};
const cases = ([1, 2, 3, 4, 5] as const).flatMap(stage => [1, 2, 3, 4, 5, 6].map(seed => ({ stage, seed })));

describe('調査地点の配置', () => {
  it.each(cases)('ステージ$stage（種$seed）: 別々の部屋に3つ、歩いて届く所に置く', ({ stage, seed }) => {
    const { map, rooms, start, goal, key, points } = place(stage, seed);
    expect(points).toHaveLength(3);
    const distances = calculateDistances(map, start);
    const isSameRoom = (a: Position, b: Position) => rooms.some(room => isInRoom(room, a) && isInRoom(room, b));
    for (const point of points) {
      expect(distances.has(`${point.x},${point.y}`)).toBe(true);
      for (const avoided of [start, goal, key]) expect(isSameRoom(point, avoided)).toBe(false);
      for (const other of points) if (other !== point) expect(isSameRoom(point, other)).toBe(false);
    }
  });

  it('偽の地点は、本物の数を減らさずに1つだけ足す', () => {
    const random = new SeededRandomProvider(2);
    const { map, rooms } = createMapWithRooms(getStageConfig(2).maze, random);
    const start = findStartPosition(map) as Position;
    const points = placeSurveyPoints({ rooms, map, start, avoidedRoomsWith: [], occupied: [], count: 3, hasDecoy: true }, random);
    expect(points.filter(({ isDecoy }) => !isDecoy)).toHaveLength(3);
    expect(points.filter(({ isDecoy }) => isDecoy)).toHaveLength(1);
  });

  it('罠やアイテムの上と隣を避ける', () => {
    const tiles = Array.from({ length: 5 }, (_, x) => ({ x: x + 1, y: 1 }));
    const map = [[1, 1, 1, 1, 1, 1, 1], [1, 0, 0, 0, 0, 0, 1], [1, 1, 1, 1, 1, 1, 1]] as const;
    const room: Room = { rect: { x: 1, y: 1, width: 5, height: 1 }, center: { x: 3, y: 1 }, tiles };
    const startRoomOutside = { x: 1, y: 1 };
    const input = { rooms: [room], map: map.map(row => [...row]), start: startRoomOutside, avoidedRoomsWith: [], count: 1 };
    expect(placeSurveyPoints({ ...input, occupied: [] }, new SeededRandomProvider(1))).toEqual([]);

    const connected = { ...input, rooms: [{ ...room, rect: { x: 2, y: 1, width: 4, height: 1 }, tiles: tiles.slice(1) }] };
    const occupied = [{ x: 2, y: 1 }, { x: 3, y: 1 }];
    for (const seed of [1, 2, 3, 4]) {
      expect(placeSurveyPoints({ ...connected, occupied }, new SeededRandomProvider(seed))[0]).toMatchObject({ x: 5, y: 1 });
    }
  });
});
