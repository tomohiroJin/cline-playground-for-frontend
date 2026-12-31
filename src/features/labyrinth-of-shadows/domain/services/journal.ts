/**
 * 手記のドメインロジック
 * 1回の迷宮に、まだ読んでいない手記を2枚置く
 */
import type { Entity } from '../types';
import { JOURNAL } from '../journal-text';
import { walkingDistances } from './pathfinding';
import { wallSides } from './wall-side';

export const NOTES_PER_MAZE = 2;
/** 開始地点から歩く、最低の距離（セル） */
const MIN_START_DISTANCE = 4;

/** 読んだ番号から、次に置く手記の番号を選ぶ */
export const chooseNoteIds = (read: readonly number[]): number[] =>
  JOURNAL.map((_, id) => id).filter(id => !read.includes(id)).slice(0, NOTES_PER_MAZE);

export interface NotePlan {
  readonly maze: number[][];
  /** 並びは乱数で混ざっている前提。先頭から条件に合うものを使う */
  readonly candidates: readonly Entity[];
  readonly start: Entity;
  readonly count: number;
}

/** 壁に貼るので、壁に面したセルから選ぶ。2枚目からは、置いた場所から最も遠いセルにする */
export const chooseNoteCells = ({ maze, candidates, start, count }: NotePlan): Entity[] => {
  const fromStart = walkingDistances(maze, start.x, start.y);
  const usable = candidates.filter(
    c => fromStart[c.y][c.x] >= MIN_START_DISTANCE && wallSides(maze, c).length > 0
  );
  const chosen = usable.slice(0, Math.min(1, count));
  while (chosen.length < Math.min(count, usable.length)) {
    const walks = chosen.map(c => walkingDistances(maze, c.x, c.y));
    const gap = (c: Entity) => Math.min(...walks.map(w => w[c.y][c.x]));
    chosen.push(usable.reduce((best, c) => (gap(c) > gap(best) ? c : best)));
  }
  return [...chosen];
};
