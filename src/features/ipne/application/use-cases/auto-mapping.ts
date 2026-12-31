/**
 * 自動マッピング機能
 * プレイヤーの移動に応じて探索状態を更新し、マップを描画する
 */
import { drawMapClues } from './draw-map-clues';
import {
  AutoMapState,
  ExplorationState,
  ExplorationStateValue,
  Position,
  GameMap,
  TileType,
} from '../../domain/types/world';

/**
 * 探索状態を初期化（全て未探索）
 */
export function initExploration(width: number, height: number): ExplorationStateValue[][] {
  return Array.from({ length: height }, () => Array(width).fill(ExplorationState.UNEXPLORED));
}

/**
 * 探索状態を更新
 * - プレイヤー位置を「通過済み」に
 * - 隣接8マスを「可視」に（ただし壁は除外）
 */
export function updateExploration(
  exploration: ExplorationStateValue[][],
  player: Position,
  map: GameMap
): ExplorationStateValue[][] {
  // 新しい配列を作成（イミュータブル）
  const updated = exploration.map(row => [...row]);

  const { x, y } = player;
  const height = exploration.length;
  const width = exploration[0].length;

  // プレイヤー位置を通過済みに
  if (y >= 0 && y < height && x >= 0 && x < width) {
    updated[y][x] = ExplorationState.EXPLORED;
  }

  // 隣接8マスを可視に（壁は除外）
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue; // 中心（プレイヤー位置）はスキップ

      const nx = x + dx;
      const ny = y + dy;

      if (ny >= 0 && ny < height && nx >= 0 && nx < width) {
        // 壁タイルは可視にしない
        if (map[ny][nx] === TileType.WALL) {
          continue;
        }

        // 未探索の場合のみ可視にする（通過済みは上書きしない）
        if (updated[ny][nx] === ExplorationState.UNEXPLORED) {
          updated[ny][nx] = ExplorationState.VISIBLE;
        }
      }
    }
  }

  return updated;
}

/**
 * ゴールが発見されているか判定
 */
export function isGoalDiscovered(
  exploration: ExplorationStateValue[][],
  goalPos: Position
): boolean {
  const { x, y } = goalPos;
  const height = exploration.length;
  const width = exploration[0].length;

  if (y < 0 || y >= height || x < 0 || x >= width) {
    return false;
  }

  const state = exploration[y][x];
  return state === ExplorationState.EXPLORED || state === ExplorationState.VISIBLE;
}

/** 地図を描く正方形（canvas 内の px） */
export interface MapFrame {
  x: number;
  y: number;
  size: number;
}

/** 全画面モードで地図を描く位置（画面中央、80%サイズ） */
export const getFullScreenMapFrame = (canvasWidth: number, canvasHeight: number): MapFrame => {
  const size = Math.min(canvasWidth, canvasHeight) * 0.8;
  return { x: (canvasWidth - size) / 2, y: (canvasHeight - size) / 2, size };
};

/**
 * 自動マップをCanvas上に描画
 */
export function drawAutoMap(
  ctx: CanvasRenderingContext2D,
  map: GameMap,
  mapState: Pick<AutoMapState, 'exploration' | 'landmarks' | 'hints'>,
  player: Position,
  goalPos: Position,
  { x: mapX, y: mapY, size: mapSize }: MapFrame
): void {
  const { exploration } = mapState;
  const mapWidth = map[0].length;
  const mapHeight = map.length;

  const tileSize = mapSize / Math.max(mapWidth, mapHeight);

  // 半透明背景
  ctx.fillStyle = 'rgba(9, 13, 19, 0.85)';
  ctx.fillRect(mapX, mapY, mapSize, mapSize);

  // 枠線
  ctx.strokeStyle = 'rgba(124, 232, 214, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(mapX, mapY, mapSize, mapSize);

  // 探索エリアを描画（可視・通過済み）
  for (let y = 0; y < mapHeight; y++) {
    for (let x = 0; x < mapWidth; x++) {
      const state = exploration[y][x];
      const px = mapX + x * tileSize;
      const py = mapY + y * tileSize;
      const centerX = px + tileSize / 2;
      const centerY = py + tileSize / 2;
      const tileType = map[y][x];

      // 探索済み・可視のタイルのみマップ構造を表示
      if (state === ExplorationState.EXPLORED || state === ExplorationState.VISIBLE) {
        // 床タイルを描画（壁以外）
        if (tileType !== TileType.WALL) {
          const alpha = state === ExplorationState.EXPLORED ? 0.5 : 0.25;
          ctx.fillStyle = `rgba(96, 190, 178, ${alpha})`;
          ctx.fillRect(px, py, tileSize, tileSize);
        }
      }

      if (state === ExplorationState.EXPLORED) {
        // 通過済み: 十字線（濃い青）- 床の上に描画
        if (tileType !== TileType.WALL) {
          ctx.strokeStyle = 'rgba(170, 240, 226, 0.7)';
          ctx.lineWidth = 1;
          const crossSize = tileSize * 0.3;

          ctx.beginPath();
          ctx.moveTo(centerX - crossSize, centerY);
          ctx.lineTo(centerX + crossSize, centerY);
          ctx.moveTo(centerX, centerY - crossSize);
          ctx.lineTo(centerX, centerY + crossSize);
          ctx.stroke();
        }
      } else if (state === ExplorationState.VISIBLE) {
        // 可視: 小さな点（淡い青）- 床の上に描画
        if (tileType !== TileType.WALL) {
          ctx.fillStyle = 'rgba(170, 240, 226, 0.4)';
          ctx.beginPath();
          ctx.arc(centerX, centerY, tileSize * 0.15, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // ゴール位置（発見後のみ）
  if (isGoalDiscovered(exploration, goalPos)) {
    const goalX = mapX + goalPos.x * tileSize;
    const goalY = mapY + goalPos.y * tileSize;

    ctx.fillStyle = '#10b981';
    ctx.fillRect(goalX, goalY, tileSize, tileSize);
  }

  drawMapClues(ctx, mapState, { x: mapX, y: mapY, size: mapSize }, tileSize, mapWidth, mapHeight);

  // プレイヤー位置（円形マーカー）
  const playerX = mapX + player.x * tileSize + tileSize / 2;
  const playerY = mapY + player.y * tileSize + tileSize / 2;

  // プレイヤーマーカーを視認可能なサイズに（最小4px）
  const playerRadius = Math.max(tileSize * 0.4, 4);

  ctx.fillStyle = '#ffb562';
  ctx.beginPath();
  ctx.arc(playerX, playerY, playerRadius, 0, Math.PI * 2);
  ctx.fill();

  // プレイヤー位置をより見やすくするための白い縁取り
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(playerX, playerY, playerRadius, 0, Math.PI * 2);
  ctx.stroke();
}
