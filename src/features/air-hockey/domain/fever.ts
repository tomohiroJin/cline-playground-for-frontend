/**
 * フィーバー（得点の無い時間が続くと、パックが増える）
 */
import type { GameConstants } from './constants';
import { entityFactory } from './entities';
import { randomBetween } from './random';
import type { GameState, RandomFn } from './types';

const addExtraPuck = (random: RandomFn, game: GameState, consts: GameConstants): void => {
  const { WIDTH: W, HEIGHT: H } = consts.CANVAS;
  game.pucks.push(
    entityFactory.createPuck(W / 2, H / 2, randomBetween(random, -1, 1), randomBetween(random, -2, 2) || 1.5)
  );
  game.fever.extraPucks++;
};

/** フィーバーの開始と、続いている間のパックの追加。このフレームで始まったら true */
export const updateFever = (random: RandomFn, game: GameState, now: number, consts: GameConstants): boolean => {
  const { fever } = game;
  const { FEVER_TRIGGER, FEVER_INTERVAL } = consts.TIMING;
  const isStarting = !fever.active && now - fever.lastGoalTime >= FEVER_TRIGGER;
  if (isStarting) {
    fever.active = true;
    fever.extraPucks = 0;
    addExtraPuck(random, game, consts);
  }

  if (fever.active && fever.extraPucks < consts.FEVER.MAX_EXTRA_PUCKS) {
    const elapsed = now - fever.lastGoalTime - FEVER_TRIGGER;
    const expectedPucks = Math.min(Math.floor(elapsed / FEVER_INTERVAL) + 1, consts.FEVER.MAX_EXTRA_PUCKS);
    while (fever.extraPucks < expectedPucks) addExtraPuck(random, game, consts);
  }
  return isStarting;
};
