/**
 * 1フレームの処理の順番
 */
import { updateFever } from '../../domain/fever';
import { respawnObstacles } from '../../domain/obstacles';
import { updateParticles } from '../../domain/particles';
import type { GameState } from '../../domain/types';
import type { GameLoopContext } from './context';
import { drawPlaying } from './draw';
import { applyGoal } from './goal-step';
import { applyPlayerInput } from './human-input';
import { spawnItem, updateItems } from './items-step';
import { moveOpponents } from './opponents';
import type { PerfOverlay } from './perf-overlay';
import { isShowingGoal, runCountdown, runGoalEffect, runHitStop, runPaused } from './phases';
import { pushOutOverlaps, updatePucks } from './pucks-step';
import { applyCanvasShake } from './shake';

/** 試合を1フレーム分進めて描く */
const runPlaying = (
  ctx: CanvasRenderingContext2D, loop: GameLoopContext, game: GameState, perf: PerfOverlay | null, now: number
): void => {
  const { config, consts, sound } = loop;
  applyPlayerInput(loop, game);
  perf?.probe.begin('ai');
  moveOpponents(loop, game, now);
  perf?.probe.end('ai');

  perf?.probe.begin('physics');
  pushOutOverlaps(loop, game, now);
  const isFeverStarting = updateFever(Math.random, game, now, consts);
  if (isFeverStarting && config.bgmEnabled) sound.bgmSetTempo(1.3);
  spawnItem(loop, game, now);
  updateItems(loop, game, now);
  const goal = updatePucks(loop, game, now);
  perf?.probe.end('physics');

  // 得点は描いたあとに数える（ゴールに入ったパックを、このフレームで見せるため）
  perf?.probe.begin('render');
  drawPlaying(ctx, loop, game, goal?.pucks ?? game.pucks, now);
  perf?.probe.end('render');
  if (goal) applyGoal(loop, game, goal, now);

  perf?.draw(ctx);
  perf?.probe.end('total');
};

/** 今の場面に合わせて、1フレーム分の処理をする */
export const runFrame = (
  ctx: CanvasRenderingContext2D, loop: GameLoopContext, game: GameState, perf: PerfOverlay | null
): void => {
  const { config, consts, hitStop, particles, refs } = loop;
  const now = Date.now();
  applyCanvasShake(refs, now);

  if (refs.phaseRef.current === 'countdown') return runCountdown(ctx, loop, game, now);
  if (refs.phaseRef.current === 'paused') return runPaused(ctx, loop, game, now);
  if (hitStop.active) return runHitStop(ctx, loop, game, now);

  updateParticles(game.particles, game.fever.active ? particles.feverLimit : particles.limit);
  respawnObstacles(game.obstacleStates, now, config.field.obstacleRespawnMs ?? consts.TIMING.OBSTACLE_RESPAWN);

  if (game.goalEffect && isShowingGoal(loop, game.goalEffect, now)) {
    return runGoalEffect(ctx, loop, game, game.goalEffect, now);
  }
  game.goalEffect = null;
  runPlaying(ctx, loop, game, perf, now);
};
