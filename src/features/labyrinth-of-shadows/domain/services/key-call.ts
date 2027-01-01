/**
 * 鍵を取った音に気づいた追跡型が、その場所を捜しに来る仕組み。
 * 捜索（search）の状態を使う。来た後の動きは enemy-strategy.ts が受け持つ。
 * 影はいったん闇に溶け、最寄りの隠れ場所へ歩いて入れるだけ離れた、見えない場所から現れる
 */
import type { Enemy, Entity, GameState, KeyCall } from '../types';
import { CONFIG } from '../config';
import { GAME_BALANCE } from '../constants';
import { OMENS } from '../omens';
import { distance } from '../../../../shared/utils/math-utils';
import { mazeService } from './maze-service';
import { bfsPath, walkingDistances } from './pathfinding';
import { capEnemySpeed, keyNoiseSpeed } from './speed';

/** 現れる距離に足す余裕（セル） */
const APPEAR_MARGIN = 0.25;

const cellOf = ({ x, y }: Entity): Entity => ({ x: Math.floor(x), y: Math.floor(y) });

/** 今いる場所から、最寄りの隠れ場所までの道（セルの中心の列。最初は今いるセル）。except は候補から外す */
export const findRouteToHideSpot = (g: GameState, except?: Entity): Entity[] => {
  const here = cellOf(g.player);
  const steps = walkingDistances(g.maze, here.x, here.y);
  const stepsTo = (spot: Entity) => steps[Math.floor(spot.y)][Math.floor(spot.x)];
  const start = { x: here.x + 0.5, y: here.y + 0.5 };
  const spots = g.hideSpots.filter(s => s !== except);
  if (spots.length === 0) return [start];
  const nearest = spots.reduce((best, s) => (stepsTo(s) < stepsTo(best) ? s : best));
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
const planAppearances = (g: GameState, count: number, suspected?: Entity): Appearance[] => {
  const { keyNoiseDuration, keyCallMinArrival } = CONFIG.difficulties[g.difficulty];
  const { HIDE_MARGIN, APPEAR_GAP } = GAME_BALANCE.keyCall;
  // 疑われた光を避けて、次に近い光へ歩いても間に合わせる
  const route = findRouteToHideSpot(g, suspected);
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
const answerKey = (
  g: GameState,
  enemy: Enemy,
  { cell, wait }: Appearance,
  call: Pick<KeyCall, 'noiseLeft' | 'noiseSpeed' | 'relentless' | 'inspect'>
): void => {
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
    keyCall: { phase: 'coming', wait, stareLeft: 0, key, home, ...call },
  } satisfies Partial<Enemy>);
};

/** 今いる場所から歩いて最も近い隠れ場所 */
const findNearestSpot = (g: GameState): Entity | undefined => {
  const here = cellOf(g.player);
  const steps = walkingDistances(g.maze, here.x, here.y);
  const stepsTo = (s: Entity) => steps[Math.floor(s.y)][Math.floor(s.x)];
  return g.hideSpots.reduce<Entity | undefined>((best, s) => (!best || stepsTo(s) < stepsTo(best) ? s : best), undefined);
};

/** 影がこれから覗きに来る隠れ場所 */
export const findSuspectedSpot = (g: Pick<GameState, 'enemies'>): Entity | undefined =>
  g.enemies.find(e => e.keyCall?.inspect)?.keyCall?.inspect;

/**
 * 鍵を取った場所へ、まだ追っていない追跡型を呼ぶ。2回目からは、1体が最寄りの隠れ場所も覗く。
 * 呼べたら true。難易度ごとの回数を使い切ったか、呼べる敵がいなければ false
 */
export const callChasersToKey = (g: GameState): boolean => {
  const listeners = g.enemies.filter(e => e.type === 'chaser' && e.aiState !== 'chase');
  if (g.keyCallsLeft <= 0) return false;
  const { keyCalls, keyNoiseDuration } = CONFIG.difficulties[g.difficulty];
  const omen = OMENS[g.omen];
  const suspected = omen.peeksFirst || g.keyCallsLeft < keyCalls ? findNearestSpot(g) : undefined;
  const appearances = planAppearances(g, listeners.length, suspected);
  if (appearances.length === 0) return false;
  g.keyCallsLeft--;
  appearances.forEach((appearance, i) => answerKey(g, listeners[i], appearance, {
    noiseLeft: keyNoiseDuration * omen.keyNoise,
    noiseSpeed: keyNoiseSpeed,
    relentless: false,
    inspect: i === 0 ? suspected : undefined,
  }));
  return true;
};

/** 最後の鍵の後の追い方。隠れない限り居場所が伝わり続け、消えない */
const pursuitCall = (g: GameState) => ({
  noiseLeft: Infinity,
  noiseSpeed: GAME_BALANCE.player.MOVE_SPEED * CONFIG.difficulties[g.difficulty].escapeSpeedRatio,
  relentless: true,
});

/** 扉までの道から見えず、扉と反対の側にある場所のうち、ほどよく離れた所を影の数だけ選ぶ */
const planPursuit = (g: GameState, count: number): Entity[] => {
  const [here, exit] = [cellOf(g.player), cellOf(g.exit)];
  const fromPlayer = walkingDistances(g.maze, here.x, here.y);
  const toExit = walkingDistances(g.maze, exit.x, exit.y);
  const route = findRouteToExit(g);
  const away = GAME_BALANCE.enemy.MIN_APPEAR_DISTANCE + APPEAR_MARGIN;
  /** 望ましい場所から外れた度合い。扉の側にいることを、最も避ける */
  const misfit = (c: Entity) => {
    const [x, y] = [Math.floor(c.x), Math.floor(c.y)];
    const ahead = Math.max(0, toExit[here.y][here.x] - toExit[y][x]);
    const isSeen = route.some(r => mazeService.hasLineOfSight(g.maze, r.x, r.y, c.x, c.y));
    return ahead * 10 + (isSeen ? 5 : 0) + Math.abs(fromPlayer[y][x] - GAME_BALANCE.escape.APPEAR_STEPS);
  };
  const candidates = fromPlayer
    .flatMap((row, y) => row.map((steps, x) => ({ x: x + 0.5, y: y + 0.5, steps })))
    .filter(c => c.steps < Infinity && distance(c.x, c.y, g.player.x, g.player.y) > away)
    .map(c => ({ c, score: misfit(c) }))
    .sort((a, b) => a.score - b.score);
  const chosen: Entity[] = [];
  for (const { c } of candidates) {
    if (chosen.length === count) break;
    // 1体ずつ離して現れさせると前に回り込むので、重ならない程度に近くへ置く
    if (chosen.every(o => distance(o.x, o.y, c.x, c.y) >= 2)) chosen.push(c);
  }
  return chosen;
};

/** 今いる場所から扉までの道（セルの中心の列） */
export const findRouteToExit = (g: GameState): Entity[] => {
  const here = cellOf(g.player);
  return [{ x: here.x + 0.5, y: here.y + 0.5 }, ...bfsPath(g.maze, g.player.x, g.player.y, g.exit.x, g.exit.y)];
};

/** 最後の鍵を取ったとき。影がすべて目を覚まし、扉まで追ってくる */
export const startEscape = (g: GameState): void => {
  g.escaping = true;
  const { HEAD_START, HEAD_START_PER_EVADE } = GAME_BALANCE.escape;
  // 闇へ帰した影ほど、眠りが深い
  const wait = HEAD_START + g.stats.evaded * HEAD_START_PER_EVADE * OMENS[g.omen].evade;
  const chasers = g.enemies.filter(e => e.type === 'chaser' && !(e.active && e.aiState === 'chase'));
  planPursuit(g, chasers.length).forEach((cell, i) =>
    answerKey(g, chasers[i], { cell, wait }, pursuitCall(g)));
};

/** 逃走中に追うのをやめた影を、その場から、少し間をおいて追わせる */
export const rejoinPursuit = (g: GameState, e: Enemy): void =>
  answerKey(g, e, { cell: { x: e.x, y: e.y }, wait: GAME_BALANCE.escape.REJOIN_DELAY }, pursuitCall(g));
