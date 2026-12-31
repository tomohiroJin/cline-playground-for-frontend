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

/** 画面に出すタイル数 */
export type ViewportTiles = Readonly<{ tilesX: number; tilesY: number }>;

/** これより狭い画面では、横のタイル数を減らして1マスを大きく見せる（px） */
const NARROW_WIDTH = 480;
const NARROW_TILES: ViewportTiles = { tilesX: 11, tilesY: 11 };

/** 戦場の幅に合うタイル数 */
export const getViewportTiles = (availableWidth: number): ViewportTiles =>
  availableWidth < NARROW_WIDTH ? NARROW_TILES : VIEWPORT_CONFIG;

/**
 * 利用可能な領域からタイルサイズを計算する
 * @param availableWidth - コンテナの幅（px）
 * @param availableHeight - コンテナの高さ（px）
 * @returns 最適な tileSize（px、整数値）
 */
export function calculateTileSize(
  availableWidth: number,
  availableHeight: number,
  { tilesX, tilesY }: ViewportTiles = VIEWPORT_CONFIG
): number {
  const rawTileW = availableWidth / tilesX;
  const rawTileH = availableHeight / tilesY;
  const rawTile = Math.floor(Math.min(rawTileW, rawTileH));
  return Math.max(
    VIEWPORT_CONFIG.minTileSize,
    Math.min(VIEWPORT_CONFIG.maxTileSize, rawTile)
  );
}

/**
 * tileSize からキャンバスサイズを算出する
 */
export function getCanvasSize(
  tileSize: number,
  { tilesX, tilesY }: ViewportTiles = VIEWPORT_CONFIG
): {
  width: number;
  height: number;
} {
  return {
    width: tilesX * tileSize,
    height: tilesY * tileSize,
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
  tileSize: number = 48,
  { tilesX, tilesY }: ViewportTiles = VIEWPORT_CONFIG
): Viewport {
  const halfW = Math.floor(tilesX / 2);
  const halfH = Math.floor(tilesY / 2);

  // プレイヤーを中心に配置
  let x = player.x - halfW;
  let y = player.y - halfH;

  // マップ端でクランプ（ビューポートがマップ外に出ないように）
  // マップがビューポートより小さい場合は0に固定
  const maxX = Math.max(0, mapWidth - tilesX);
  const maxY = Math.max(0, mapHeight - tilesY);

  x = Math.max(0, Math.min(x, maxX));
  y = Math.max(0, Math.min(y, maxY));

  return {
    x,
    y,
    width: tilesX,
    height: tilesY,
    tileSize,
  };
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
  mapHeight: number,
  { tilesX, tilesY }: ViewportTiles = VIEWPORT_CONFIG
): Position {
  // タイル中心（+0.5）を画面中央に置くための原点
  let x = center.x + 0.5 - tilesX / 2;
  let y = center.y + 0.5 - tilesY / 2;

  const maxX = Math.max(0, mapWidth - tilesX);
  const maxY = Math.max(0, mapHeight - tilesY);

  x = Math.max(0, Math.min(x, maxX));
  y = Math.max(0, Math.min(y, maxY));

  return { x, y };
}
