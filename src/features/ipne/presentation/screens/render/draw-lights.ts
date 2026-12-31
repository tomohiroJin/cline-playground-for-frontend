/**
 * 光源を集めて、灯りと影を画面に掛ける
 */
import { TileType } from '../../../domain/types/world';
import type { Position } from '../../../domain/types/world';
import { WallState, WallType } from '../../../domain/types/gimmicks';
import { EnemyType } from '../../../domain/types/enemy';
import type { Enemy, EnemyTypeValue } from '../../../domain/types/enemy';
import { SurveyState } from '../../../domain/types/survey';
import { drawLighting, getFlicker, getLanternColor } from '../../effects/lighting';
import type { Light } from '../../effects/lighting';
import { computeVisibilityPolygon } from '../../effects/visibility';
import { getTerrainTheme } from '../../sprites/terrain-texture';
import { getWallDecor, WallDecor } from '../../sprites/terrain-decor';
import { getWarningTiles } from './draw-attack-warnings';
import { forEachVisibleTile, getGoalColor } from './draw-terrain';
import { ITEM_GLOW } from './draw-world';
import type { FrameContext } from './render-context';

/** 自分の灯りが届く半径（マス） */
const LANTERN_RADIUS = 7.5;

type Rgb = Light['color'];

/** 敵の核の光。暗がりでも居場所が分かるだけの強さを持たせる */
const ENEMY_LIGHTS: Record<EnemyTypeValue, { color: Rgb; radius: number }> = {
  [EnemyType.PATROL]: { color: [190, 140, 255], radius: 1.7 },
  [EnemyType.CHARGE]: { color: [255, 130, 100], radius: 1.7 },
  [EnemyType.RANGED]: { color: [255, 176, 90], radius: 2.4 },
  [EnemyType.SPECIMEN]: { color: [110, 235, 255], radius: 1.8 },
  [EnemyType.BOSS]: { color: [255, 120, 80], radius: 3.6 },
  [EnemyType.MINI_BOSS]: { color: [255, 120, 180], radius: 2.8 },
  [EnemyType.MEGA_BOSS]: { color: [190, 110, 255], radius: 4.4 },
};

/** 構えている敵は強く光る */
const getEnemyStrength = ({ attackWindupUntil, isDying }: Enemy): number =>
  isDying ? 0.3 : attackWindupUntil === undefined ? 0.72 : 1;

/** 画面の左上を原点とした、画面内の光源 */
export const collectLights = (frame: FrameContext): Light[] => {
  const { map, player, enemies, items, now, currentStage, cameraOrigin, visualPositionsRef } = frame;
  const lights: Light[] = [];
  const add = ({ x, y }: Position, light: Omit<Light, 'x' | 'y'>) =>
    lights.push({ ...light, x: x + 0.5 - cameraOrigin.x, y: y + 0.5 - cameraOrigin.y });
  const { glow } = getTerrainTheme(currentStage);

  forEachVisibleTile(frame, (x, y) => {
    const decor = getWallDecor(map, x, y);
    if (decor === WallDecor.TORCH) add({ x, y: y + 0.4 }, { color: glow, radius: 4.2 * getFlicker(now, x), strength: 0.85 });
    else if (decor === WallDecor.RUNE) add({ x, y: y + 0.3 }, { color: glow, radius: 1.6, strength: 0.4 });
    else if (map[y][x] === TileType.GOAL) add({ x, y }, { color: getGoalColor(player.hasKey), radius: 3.4, strength: 0.8 });
    else if (map[y][x] === TileType.START) add({ x, y }, { color: glow, radius: 2, strength: 0.4 });
  });

  const { tileSize, canvas } = frame;
  const isNearScreen = ({ x, y }: Position) =>
    x > cameraOrigin.x - 5 && x < cameraOrigin.x + canvas.width / tileSize + 5 &&
    y > cameraOrigin.y - 5 && y < cameraOrigin.y + canvas.height / tileSize + 5;

  for (const item of items) {
    if (isNearScreen(item)) add(item, { color: ITEM_GLOW[item.type], radius: 1.6, strength: 0.75 });
  }
  for (const point of frame.surveyPoints ?? []) {
    if (point.state !== SurveyState.DONE && isNearScreen(point)) add(point, { color: [124, 232, 214], radius: 2.8, strength: 0.8 });
  }
  for (const enemy of enemies) {
    if (!isNearScreen(enemy)) continue;
    const { color, radius } = ENEMY_LIGHTS[enemy.type];
    add(visualPositionsRef.current.resolve(`enemy-${enemy.id}`, enemy, now), { color, radius, strength: getEnemyStrength(enemy) });
  }
  // 攻撃が届くマスは、灯りの外でもはっきり見せる
  for (const tile of getWarningTiles(frame).values()) {
    add(tile, { color: [255, 190, 180], radius: 1, strength: 0.7 });
  }
  return lights;
};

export const drawLights = (frame: FrameContext): void => {
  const { ctx, canvas, map, walls, now, currentStage, tileSize, cameraOrigin, playerVisual } = frame;
  const origin = { x: playerVisual.x + 0.5, y: playerVisual.y + 0.5 };
  const openTiles = new Set(
    walls.filter(({ type, state }) => type === WallType.BREAKABLE && state === WallState.BROKEN).map(({ x, y }) => `${x},${y}`)
  );
  const radius = LANTERN_RADIUS * getFlicker(now, 0);
  const toView = ({ x, y }: Position): Position => ({ x: x - cameraOrigin.x, y: y - cameraOrigin.y });
  drawLighting(ctx, {
    columns: canvas.width / tileSize,
    rows: canvas.height / tileSize,
    stage: currentStage,
    lantern: {
      ...toView(origin),
      radius,
      color: getLanternColor(currentStage),
      strength: 1,
      shape: computeVisibilityPolygon(map, origin, radius, openTiles).map(toView),
    },
    lights: collectLights(frame),
  }, canvas.width, canvas.height);
};
