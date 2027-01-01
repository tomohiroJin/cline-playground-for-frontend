/**
 * 手に持つ道具。持てるのは1つだけで、使い切るまで次は拾えない。
 * 加速はその場で効き、ほかは足もとに置く
 */
import type { BoxContent, Enemy, GameState, ToolType } from '../types';
import { distance } from '../../../../shared/utils/math-utils';
import { GAME_BALANCE } from '../constants';
import { OMENS } from '../omens';
import type { NoiseSource } from './enemy-strategy';
import { blockHideSpots, isInHideSpot } from './hide-spot';

const { tool: TOOL, timing, scoring } = GAME_BALANCE;

export const TOOL_TYPES: readonly ToolType[] = ['speed', 'candle', 'ward', 'bell'];

/** 並びを混ぜた道具の列。最初の1つを始めから持ち、残りを床に置く */
export const shuffleTools = (randomFn: () => number): ToolType[] =>
  TOOL_TYPES.map(type => ({ type, order: randomFn() })).sort((a, b) => a.order - b.order).map(t => t.type);

/** ？箱の中身を引く */
export const drawBoxContent = (trapRate: number, randomFn: () => number): BoxContent => {
  if (randomFn() < trapRate) return 'noise';
  const gifts: readonly BoxContent[] = [...TOOL_TYPES, 'stones'];
  return gifts[Math.floor(randomFn() * gifts.length)];
};

/** 置いた蝋燭のそばか。ここでは隠れゲージも減らない */
export const isByCandle = (g: GameState): boolean =>
  g.placed.some(p => p.type === 'candle' && distance(p.x, p.y, g.player.x, g.player.y) <= TOOL.CANDLE_RADIUS);

/** 今いる所で隠れられるか。隠れ場所の中か、置いた蝋燭のそば */
export const isSheltered = (g: GameState): boolean =>
  isInHideSpot(g.hideSpots, g.player.x, g.player.y) || isByCandle(g);

/**
 * 追っていない影は、青い火のあるセルも避けて歩く。
 * 塞ぐのは火のあるセルだけにして、2セル幅の通路なら隣を通り抜けられるようにする
 */
const refreshSearchMaze = (g: GameState): void => {
  const maze = blockHideSpots(g.maze, g.hideSpots);
  g.placed.filter(p => p.type === 'candle').forEach(p => { maze[Math.floor(p.y)][Math.floor(p.x)] = 1; });
  g.searchMaze = maze;
};

/** 持っている道具を使う。使った道具を返す */
export const tryUseTool = (g: GameState): ToolType | undefined => {
  const type = g.tool;
  if (!type) return undefined;
  if (type === 'speed') {
    if (g.hiding || g.speedBoost > 0) return undefined;
    g.speedBoost = timing.SPEED_BOOST_DURATION;
  } else {
    if (type === 'candle' && g.hiding) return undefined;
    const { x, y } = g.player;
    const left = { candle: TOOL.CANDLE_DURATION, ward: Infinity, bell: TOOL.BELL_DELAY }[type];
    g.placed.push({ type, x, y, left, ringsLeft: type === 'bell' ? TOOL.BELL_RINGS : 0 });
    if (type === 'candle') refreshSearchMaze(g);
  }
  g.tool = undefined;
  g.stats.toolsUsed++;
  return type;
};

/** 札を踏んだ影を闇へ封じる。鍵の音で来た最後の1体なら、やり過ごしたことになる */
const seal = (g: GameState, e: Enemy): void => {
  const wasCalled = !!e.keyCall && !e.keyCall.relentless;
  Object.assign(e, {
    active: false, actTime: g.gTime + TOOL.SEAL_DURATION, keyCall: undefined, warp: undefined, aiState: 'patrol', path: [],
  } satisfies Partial<Enemy>);
  g.score += scoring.SEAL_BONUS;
  if (wasCalled && !g.enemies.some(o => o.keyCall)) g.stats.evaded++;
};

export interface PlacedResult {
  /** 鳴った鈴の音 */
  readonly noise?: NoiseSource;
  readonly sealed: boolean;
  readonly candleOut: boolean;
}

/** 置いた道具の時間を進める */
export const updatePlaced = (g: GameState, dt: number): PlacedResult => {
  let noise: NoiseSource | undefined;
  let [sealed, candleOut] = [false, false];
  g.placed = g.placed.filter(p => {
    if (p.type === 'ward') {
      const within = (radius: number) => g.enemies.filter(e => e.active && distance(e.x, e.y, p.x, p.y) <= radius);
      const isStepped = within(TOOL.WARD_RADIUS).length > 0;
      // 踏んだ影だけでなく、そばの影もまとめて封じる
      if (isStepped) {
        within(TOOL.SEAL_RADIUS).forEach(e => seal(g, e));
        g.sealed = { x: p.x, y: p.y, at: g.gTime };
      }
      sealed ||= isStepped;
      return !isStepped;
    }
    p.left -= dt;
    if (p.left > 0) return true;
    if (p.type === 'candle') {
      candleOut = true;
      return false;
    }
    noise = { x: p.x, y: p.y, radius: TOOL.BELL_RADIUS * OMENS[g.omen].noise };
    p.ringsLeft--;
    p.left = TOOL.BELL_INTERVAL;
    return p.ringsLeft > 0;
  });
  if (candleOut) refreshSearchMaze(g);
  return { noise, sealed, candleOut };
};
