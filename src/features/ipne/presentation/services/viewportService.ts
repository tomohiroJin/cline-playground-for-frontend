/**
 * ビューポート/カメラシステム
 * プレイヤー周辺のみを表示するためのビューポート計算
 * タイルサイズは利用可能領域から動的に計算される
 */
import { Position } from '../../domain/types/world';

/** ビューポート設定 */
export interface Viewport {
  /** ビューポート左上のワールド座標（タイル単位） */
  x: number;
  /** ビューポート左上のワールド座標（タイル単位） */
  y: number;
  /** 表示するタイル数（横） */
  width: number;
  /** 表示するタイル数（縦） */
  height: number;
  /** タイルサイズ（ピクセル） */
  tileSize: number;
}

/** ビューポート設定定数 */
export const VIEWPORT_CONFIG = {
  /** 横方向に表示するタイル数（視界を狭くして探索感を増す） */
  tilesX: 15,
  /** 縦方向に表示するタイル数（視界を狭くして探索感を増す） */
  tilesY: 11,
  /** 最小タイルサイズ（ピクセル） */
  minTileSize: 32,
  /** 最大タイルサイズ（ピクセル） */
  maxTileSize: 128,
} as const;

/**
 * 利用可能な領域からタイルサイズを計算する
 * @param availableWidth - コンテナの幅（px）
 * @param availableHeight - コンテナの高さ（px）
 * @returns 最適な tileSize（px、整数値）
 */
export function calculateTileSize(
  availableWidth: number,
  availableHeight: number
): number {
  const rawTileW = availableWidth / VIEWPORT_CONFIG.tilesX;
  const rawTileH = availableHeight / VIEWPORT_CONFIG.tilesY;
  const rawTile = Math.floor(Math.min(rawTileW, rawTileH));
  return Math.max(
    VIEWPORT_CONFIG.minTileSize,
    Math.min(VIEWPORT_CONFIG.maxTileSize, rawTile)
  );
}

/**
 * tileSize からキャンバスサイズを算出する
 */
export function getCanvasSize(tileSize: number): {
  width: number;
  height: number;
} {
  return {
    width: VIEWPORT_CONFIG.tilesX * tileSize,
    height: VIEWPORT_CONFIG.tilesY * tileSize,
  };
}

/**
 * プレイヤー位置を中心としたビューポートを計算
 * マップ端ではクランプして、ビューポートがマップ外に出ないようにする
 *
 * @param player - プレイヤー位置
 * @param mapWidth - マップの幅（タイル数）
 * @param mapHeight - マップの高さ（タイル数）
 * @param tileSize - タイルサイズ（ピクセル）
 * @returns 計算されたビューポート
 */
export function calculateViewport(
  player: Position,
  mapWidth: number,
  mapHeight: number,
  tileSize: number = 48
): Viewport {
  const halfW = Math.floor(VIEWPORT_CONFIG.tilesX / 2);
  const halfH = Math.floor(VIEWPORT_CONFIG.tilesY / 2);

  // プレイヤーを中心に配置
  let x = player.x - halfW;
  let y = player.y - halfH;

  // マップ端でクランプ（ビューポートがマップ外に出ないように）
  // マップがビューポートより小さい場合は0に固定
  const maxX = Math.max(0, mapWidth - VIEWPORT_CONFIG.tilesX);
  const maxY = Math.max(0, mapHeight - VIEWPORT_CONFIG.tilesY);

  x = Math.max(0, Math.min(x, maxX));
  y = Math.max(0, Math.min(y, maxY));

  return {
    x,
    y,
    width: VIEWPORT_CONFIG.tilesX,
    height: VIEWPORT_CONFIG.tilesY,
    tileSize,
  };
}

/**
 * ワールド座標をスクリーン座標に変換
 *
 * @param worldX - ワールドX座標（タイル単位）
 * @param worldY - ワールドY座標（タイル単位）
 * @param viewport - 現在のビューポート
 * @returns スクリーン座標（ピクセル）、またはビューポート外の場合はnull
 */
export function worldToScreen(
  worldX: number,
  worldY: number,
  viewport: Viewport
): { x: number; y: number } | null {
  const screenX = worldX - viewport.x;
  const screenY = worldY - viewport.y;

  // ビューポート外かチェック
  if (
    screenX < 0 ||
    screenX >= viewport.width ||
    screenY < 0 ||
    screenY >= viewport.height
  ) {
    return null;
  }

  return {
    x: screenX * viewport.tileSize,
    y: screenY * viewport.tileSize,
  };
}

/**
 * プレイヤーがビューポート内にいるか確認
 *
 * @param player - プレイヤー位置
 * @param viewport - 現在のビューポート
 * @returns プレイヤーがビューポート内にいるかどうか
 */
export function isPlayerInViewport(player: Position, viewport: Viewport): boolean {
  const relX = player.x - viewport.x;
  const relY = player.y - viewport.y;

  return (
    relX >= 0 &&
    relX < viewport.width &&
    relY >= 0 &&
    relY < viewport.height
  );
}

/**
 * 補間位置（小数タイル座標）を中心とした浮動小数のカメラ原点を計算する
 *
 * calculateViewport の実数版。整数タイル位置を渡すと calculateViewport の
 * x/y と一致する（15/2 の floor=7 と 7.5-0.5 が同値のため）。
 * マップ端のクランプ挙動も calculateViewport と同一。
 *
 * @param center - カメラ中心のタイル座標（補間済み・小数可）
 * @param mapWidth - マップの幅（タイル数）
 * @param mapHeight - マップの高さ（タイル数）
 * @returns ビューポート左上のワールド座標（タイル単位・小数）
 */
export function calculateCameraOrigin(
  center: Position,
  mapWidth: number,
  mapHeight: number
): Position {
  // タイル中心（+0.5）を画面中央に置くための原点
  let x = center.x + 0.5 - VIEWPORT_CONFIG.tilesX / 2;
  let y = center.y + 0.5 - VIEWPORT_CONFIG.tilesY / 2;

  const maxX = Math.max(0, mapWidth - VIEWPORT_CONFIG.tilesX);
  const maxY = Math.max(0, mapHeight - VIEWPORT_CONFIG.tilesY);

  x = Math.max(0, Math.min(x, maxX));
  y = Math.max(0, Math.min(y, maxY));

  return { x, y };
}
