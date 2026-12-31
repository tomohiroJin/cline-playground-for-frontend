/** 物語の場面のカメラ。何行目かで決まる目標へ、なめらかに寄せる。描画に触れない純粋モジュール */
import type { BackdropScene } from './Backdrop';

type Vec3 = readonly [number, number, number];

export interface CameraPose {
  readonly at: Vec3;
  readonly look: Vec3;
  readonly fov: number;
  /** 傾き（ラジアン） */
  readonly roll: number;
}

/** 廊下の中心線 */
export const CORRIDOR_Z = 2;
/** 牢の格子の位置 */
export const BARS_X = 3.4;
/** 縦穴の半径 */
export const ABYSS_RADIUS = 8;

/** はるか下で見上げる者の、灯りのあたり */
const WATCHER_AT: Vec3 = [0, -31.2, -7];

const pose = (at: Vec3, look: Vec3, fov = 70, roll = 0): CameraPose => ({ at, look, fov, roll });

const PATHS: Record<BackdropScene, readonly CameraPose[]> = {
  title: [pose([4.3, 1.45, CORRIDOR_Z + 0.25], [12, 1.3, CORRIDOR_Z - 0.1], 62)],
  titleCleared: [pose([1, 1.9, ABYSS_RADIUS - 2], [-2.2, -11, -3], 70)],
  intro: [
    pose([1.45, 0.22, CORRIDOR_Z + 0.35], [2.3, 0.75, CORRIDOR_Z - 0.6], 62, 0.95),
    pose([1.45, 0.24, CORRIDOR_Z + 0.35], [2.6, 0.5, CORRIDOR_Z - 0.4], 62, 0.8),
    pose([1.35, 0.7, CORRIDOR_Z + 0.3], [2.8, 0.5, CORRIDOR_Z - 0.2], 64, 0.3),
    pose([1.3, 1, CORRIDOR_Z + 0.25], [2.35, 0.2, CORRIDOR_Z + 0.35], 60, 0.05),
    pose([1.7, 1.5, CORRIDOR_Z + 0.1], [5, 1.35, CORRIDOR_Z], 66),
    pose([3.1, 1.5, CORRIDOR_Z], [12, 1.4, CORRIDOR_Z], 62),
  ],
  victory: [
    pose([0, 1.5, ABYSS_RADIUS + 4.2], [0, 1.4, 0], 66),
    pose([0, 1.5, ABYSS_RADIUS + 1.6], [0, 1.5, 0], 62),
    pose([0, 1.65, ABYSS_RADIUS - 0.4], [0, -1.5, -ABYSS_RADIUS], 74),
    pose([0, 1.7, ABYSS_RADIUS - 1.9], [0, -13, -3], 74),
    pose([0, 1.5, ABYSS_RADIUS - 2.3], WATCHER_AT, 15),
    pose([0, 1.5, ABYSS_RADIUS - 2.3], WATCHER_AT, 27),
  ],
  gameover: [
    pose([6, 1.45, CORRIDOR_Z], [9, 1.6, CORRIDOR_Z], 66),
    pose([5.7, 0.8, CORRIDOR_Z], [8, 1.75, CORRIDOR_Z], 62, 0.25),
    pose([5.6, 0.3, CORRIDOR_Z], [7.5, 1.3, CORRIDOR_Z], 62, 0.7),
  ],
  timeout: [
    pose([6, 1.45, CORRIDOR_Z], [9, 1.7, CORRIDOR_Z], 68),
    pose([5.8, 0.8, CORRIDOR_Z], [8, 1.6, CORRIDOR_Z], 64, 0.2),
    pose([5.7, 0.3, CORRIDOR_Z], [7.5, 1.3, CORRIDOR_Z], 62, 0.6),
  ],
};

export const poseAt = (scene: BackdropScene, step: number): CameraPose => {
  const path = PATHS[scene];
  return path[Math.min(Math.max(step, 0), path.length - 1)];
};
