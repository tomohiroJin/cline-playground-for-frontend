/**
 * KEYS & ARMS — 配置の型定義
 */

/** 2D 座標 */
export interface Position {
  readonly x: number;
  readonly y: number;
}

/** 洞窟の部屋ナビゲーション */
export interface RoomNavigation {
  readonly l?: number;
  readonly r?: number;
  readonly u?: number;
  readonly d?: number;
}
