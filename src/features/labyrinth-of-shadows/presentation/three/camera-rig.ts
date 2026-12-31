/** カメラの位置と向きの計算。描画に触れない純粋モジュール */
import type { Entity } from '../../domain/types';
import { countOpenCells } from '../../domain/services/facing';
import { wallSides } from '../../domain/services/wall-side';
import { EYE_HEIGHT } from './geometry';

export interface HideView {
  /** 壁際へ身を寄せる分のずれ（セル） */
  readonly backX: number;
  readonly backZ: number;
  /** 通路の側を向く角度 */
  readonly angle: number;
}

/** 壁際へ寄る距離。プレイヤーの半径より内側に収める */
const LEAN_BACK = 0.2;
const DIAGONAL = 1.5;

/**
 * 隠れたときの見え方。隅を背にして、通路の側を向く。
 * 片方の通路だけが長ければ、そちらへ少し寄せる
 */
export const planHideView = (maze: number[][], spot: Entity): HideView => {
  const cell = { x: Math.floor(spot.x), y: Math.floor(spot.y) };
  const walls = wallSides(maze, cell);
  const pick = (axis: 'dx' | 'dy') => -(walls.find(w => w[axis] !== 0)?.[axis] ?? 0);
  const [ox, oy] = [pick('dx'), pick('dy')];
  const [reachX, reachY] = [
    ox === 0 ? 0 : countOpenCells(maze, cell, ox, 0), oy === 0 ? 0 : countOpenCells(maze, cell, 0, oy),
  ];
  const weight = (own: number, other: number) => (own > other ? DIAGONAL : 1);
  const angle = Math.atan2(oy * weight(reachY, reachX), ox * weight(reachX, reachY));
  const length = Math.hypot(ox, oy) || 1;
  return { backX: (-ox / length) * LEAN_BACK, backZ: (-oy / length) * LEAN_BACK, angle };
};

/** 起き上がるまでの時間（ms） */
export const WAKE_DURATION = 2200;
const LYING_HEIGHT = 0.35;

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

/** 迷宮に入った直後の、床から起き上がる動き。elapsed は入ってからの時間（ms） */
export const wakePose = (elapsed: number, reducedMotion: boolean) => {
  if (reducedMotion || elapsed >= WAKE_DURATION) return { height: EYE_HEIGHT, pitch: 0, roll: 0 };
  const t = easeOut(elapsed / WAKE_DURATION);
  return { height: LYING_HEIGHT + (EYE_HEIGHT - LYING_HEIGHT) * t, pitch: 0.35 * (1 - t), roll: 0.45 * (1 - t) };
};

/** 歩くときの揺れ。distance は歩いた長さ（セル） */
export const walkBob = (distance: number, amount: number) => ({
  y: Math.abs(Math.sin(distance * 3.4)) * -0.035 * amount,
  side: Math.sin(distance * 3.4) * 0.02 * amount,
});
