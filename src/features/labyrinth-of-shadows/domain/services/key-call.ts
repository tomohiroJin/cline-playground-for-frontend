/**
 * 鍵を取った音に気づいた追跡型が、その場所を捜しに来る仕組み。
 * 捜索（search）の状態を使う。来た後の動きは enemy-strategy.ts が受け持つ。
 * 影はいったん闇に溶け、最寄りの隠れ場所へ歩いて入れるだけ離れた、見えない場所から現れる
 */
import type { Enemy, Entity, GameState } from '../types';
import { CONFIG } from '../config';
import { GAME_BALANCE } from '../constants';
import { distance } from '../../../../shared/utils/math-utils';
import { mazeService } from './maze-service';
import { bfsPath, walkingDistances } from './pathfinding';
import { capEnemySpeed, keyNoiseSpeed } from './speed';

/** 現れる距離に足す余裕（セル） */
const APPEAR_MARGIN = 0.25;

const cellOf = ({ x, y }: Entity): Entity => ({ x: Math.floor(x), y: Math.floor(y) });

/** 今いる場所から、最寄りの隠れ場所までの道（セルの中心の列。最初は今いるセル） */
export const findRouteToHideSpot = (g: GameState): Entity[] => {
  const here = cellOf(g.player);
  const steps = walkingDistances(g.maze, here.x, here.y);
  const stepsTo = (spot: Entity) => steps[Math.floor(spot.y)][Math.floor(spot.x)];
  const start = { x: here.x + 0.5, y: here.y + 0.5 };
  if (g.hideSpots.length === 0) return [start];
  const nearest = g.hideSpots.reduce((best, s) => (stepsTo(s) < stepsTo(best) ? s : best));
  return [start, ...bfsPath(g.maze, g.player.x, g.player.y, nearest.x, nearest.y)];
};

/** 道のどこかに着くまでの歩く距離（セル）を、迷路の全セルについて求める */
const measureStepsToRoute = (maze: number[][], route: readonly Entity[]): number[][] => {
  const all = route.map(cellOf).map(c => walkingDistances(maze, c.x, c.y));
  return maze.map((row, y) => row.map((_, x) => Math.min(...all.map(steps => steps[y][x]))));
};

/** 影の現れ方。場所と、動き出すまでの時間 */
interface Appearance {
  readonly cell: Entity;
  readonly wait: number;
}

/**
 * 影が現れる場所を、影の数だけ選ぶ。
 * プレイヤーが歩いて隠れ場所へ入りきるまで着かず、その道のどこからも見えない場所のうち、最も近い所。
 * 迷路が狭くて足りないときは最も遠い所を選び、残りの時間は動き出しを待たせる
 */
const planAppearances = (g: GameState, count: number): Appearance[] => {
  const { keyNoiseDuration, keyCallMinArrival } = CONFIG.difficulties[g.difficulty];
  const { HIDE_MARGIN, APPEAR_GAP } = GAME_BALANCE.keyCall;
  const route = findRouteToHideSpot(g);
  const stepsToRoute = measureStepsToRoute(g.maze, route);
  const speed = keyNoiseDuration > 0 ? keyNoiseSpeed : capEnemySpeed(g.eSpeed);
  const arrival = Math.max(route.length / GAME_BALANCE.player.MOVE_SPEED + HIDE_MARGIN, keyCallMinArrival);
  const shortage = (c: Entity) => Math.max(0, arrival - stepsToRoute[Math.floor(c.y)][Math.floor(c.x)] / speed);

  // 壁越しでもすぐ隣だと「敵が近い！」がいきなり出るので、直線でも離す
  // 現れたフレームのうちに1歩動くので、その分の余裕を足す
  const away = GAME_BALANCE.enemy.MIN_APPEAR_DISTANCE + APPEAR_MARGIN;
  const isAway = (c: Entity) => distance(g.player.x, g.player.y, c.x, c.y) > away;
  const isUnseen = (c: Entity) => route.every(r => !mazeService.hasLineOfSight(g.maze, r.x, r.y, c.x, c.y));

  const candidates = stepsToRoute
    .flatMap((row, y) => row.map((steps, x) => ({ x: x + 0.5, y: y + 0.5, steps })))
    .filter(c => c.steps < Infinity && isAway(c) && isUnseen(c))
    .sort((a, b) => shortage(a) - shortage(b) || a.steps - b.steps);

  const chosen: Appearance[] = [];
  for (const cell of candidates) {
    if (chosen.length === count) break;
    if (chosen.some(c => distance(c.cell.x, c.cell.y, cell.x, cell.y) < APPEAR_GAP)) continue;
    chosen.push({ cell, wait: shortage(cell) });
  }
  return chosen;
};

/** 影を闇に溶かし、離れた場所から捜索の状態で来させる */
const answerKey = (g: GameState, enemy: Enemy, { cell, wait }: Appearance): void => {
  const key = { x: g.player.x, y: g.player.y };
  const home = { x: enemy.x, y: enemy.y };
  Object.assign(enemy, {
    x: cell.x,
    y: cell.y,
    active: true,
    aiState: 'search',
    lastSeenX: key.x,
    lastSeenY: key.y,
    path: [],
    pathTime: -GAME_BALANCE.enemy.PATH_RECALC_INTERVAL, // 次フレームで即パス再計算させる
    keyCall: {
      phase: 'coming', wait, noiseLeft: CONFIG.difficulties[g.difficulty].keyNoiseDuration, key, home,
    },
  } satisfies Partial<Enemy>);
};

/**
 * 鍵を取った場所へ、まだ追っていない追跡型を呼ぶ。
 * 呼べたら true。難易度ごとの回数を使い切ったか、呼べる敵がいなければ false
 */
export const callChasersToKey = (g: GameState): boolean => {
  const listeners = g.enemies.filter(e => e.type === 'chaser' && e.aiState !== 'chase');
  if (g.keyCallsLeft <= 0) return false;
  const appearances = planAppearances(g, listeners.length);
  if (appearances.length === 0) return false;
  g.keyCallsLeft--;
  appearances.forEach((appearance, i) => answerKey(g, listeners[i], appearance));
  return true;
};
