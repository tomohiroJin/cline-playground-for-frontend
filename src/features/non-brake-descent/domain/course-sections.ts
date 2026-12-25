import { OBSTACLE_TYPE, RAMP_TYPE } from './constants';
import type { Obstacle, Ramp } from './types';

/** 候補と、その出やすさ（合計に対する割合で選ぶ） */
export interface Weighted<T> {
  readonly value: T;
  readonly weight: number;
}

/** コースの区間。障害物の配分・坂の形・数を区間ごとに決める */
export interface CourseSection {
  readonly name: string;
  readonly color: string;
  /** 区間の終わり（コース全体を1とした位置。この値は次の区間に入る） */
  readonly until: number;
  /** 1本の坂に障害物を2つ置く確率 */
  readonly doubleRate: number;
  /** 障害物の配分（百分率。undefined は何も置かない） */
  readonly obstacles: readonly Weighted<Obstacle['t'] | undefined>[];
  /** 坂の形の配分（百分率） */
  readonly rampTypes: readonly Weighted<Ramp['type']>[];
}

const { HOLE_S, HOLE_L, ROCK, ENEMY, ENEMY_V, SCORE, REVERSE, FORCE_JUMP } = OBSTACLE_TYPE;
const { NORMAL, STEEP, GENTLE, V_SHAPE } = RAMP_TYPE;

/** 配分の表を短く書くための変換 */
const weights = <T>(...entries: readonly (readonly [T, number])[]): Weighted<T>[] =>
  entries.map(([value, weight]) => ({ value, weight }));

/**
 * コースの3区間
 *
 * 数値の出発点は、区間分けの前に実際に出ていた割合（小穴10・大穴16・岩21・歩く敵21・飛ぶ敵15・
 * コイン10・逆操作5・強制ジャンプ1・何も無し1 未満。2つ置く確率は 0.2 から 0.4 へ上昇）。
 * 3区間の平均をこの割合の近くに保ち、序盤を軽く、終盤を重くしている。
 */
export const COURSE_SECTIONS: readonly CourseSection[] = [
  {
    // 遅いと落ちる小穴が多め。速度を上げる意味を覚える
    name: 'ZONE 1',
    color: '#44aaff',
    until: 0.33,
    doubleRate: 0.25,
    obstacles: weights<Obstacle['t'] | undefined>(
      [HOLE_S, 13], [HOLE_L, 14], [ROCK, 19], [ENEMY, 21], [ENEMY_V, 14],
      [SCORE, 12], [REVERSE, 4], [FORCE_JUMP, 1], [undefined, 2]
    ),
    rampTypes: weights<Ramp['type']>([NORMAL, 80], [GENTLE, 14], [STEEP, 3], [V_SHAPE, 3]),
  },
  {
    name: 'ZONE 2',
    color: '#ffaa44',
    until: 0.66,
    doubleRate: 0.37,
    obstacles: weights<Obstacle['t'] | undefined>(
      [HOLE_S, 9], [HOLE_L, 16], [ROCK, 21], [ENEMY, 22], [ENEMY_V, 15],
      [SCORE, 10], [REVERSE, 5], [FORCE_JUMP, 1], [undefined, 1]
    ),
    rampTypes: weights<Ramp['type']>([NORMAL, 75], [GENTLE, 8], [STEEP, 8], [V_SHAPE, 9]),
  },
  {
    // どの速さでも避けるしかない大穴と岩が増え、急坂と谷が続く山場
    name: 'FINAL ZONE',
    color: '#ff4444',
    until: 1,
    doubleRate: 0.41,
    obstacles: weights<Obstacle['t'] | undefined>(
      [HOLE_S, 6], [HOLE_L, 20], [ROCK, 24], [ENEMY, 19], [ENEMY_V, 17],
      [SCORE, 8], [REVERSE, 5], [FORCE_JUMP, 1]
    ),
    rampTypes: weights<Ramp['type']>([NORMAL, 60], [GENTLE, 4], [STEEP, 20], [V_SHAPE, 16]),
  },
];

/** 坂の番号（0 始まり）から区間を取得する */
export const getCourseSection = (index: number, total: number): CourseSection =>
  COURSE_SECTIONS.find(section => index / total < section.until) ?? COURSE_SECTIONS[COURSE_SECTIONS.length - 1];
