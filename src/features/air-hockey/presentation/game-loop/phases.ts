/**
 * 試合の進行を止めて見せる場面（カウントダウン・ポーズ・強打の一瞬の停止・ゴールの演出）
 */
import { addGoalParticles } from '../../domain/particles';
import type { GameState, GoalEffect } from '../../domain/types';
import { renderer } from '../renderer/renderer';
import type { GameLoopContext } from './context';
import { drawBackground, drawItemGuide, drawItemsAndPucks, drawMallets, drawScaledMallets } from './draw';
import { triggerShake } from './shake';

type Ctx = CanvasRenderingContext2D;

/** E2E テストでは `?e2e=1` でカウントダウンを短くする */
const isE2ETestMode = (): boolean => {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).has('e2e');
};
const COUNTDOWN_DURATION = isE2ETestMode() ? 50 : 3000;
const GO_DISPLAY_DURATION = isE2ETestMode() ? 50 : 500;

const GOAL_SHAKE_INTENSITY = 8;
const GOAL_SHAKE_DURATION = 300;
/** スローモーション中のパックの速さの倍率 */
const GOAL_SLOW_MOTION_SCALE = 0.3;
/** 衝撃波が1フレームに広がる大きさ（px） */
const SHOCKWAVE_SPEED = 20;

/** 3・2・1・GO を見せ、終わったら試合を始める */
export const runCountdown = (ctx: Ctx, loop: GameLoopContext, game: GameState, now: number): void => {
  const { config, consts, refs, sound } = loop;
  const elapsed = now - refs.countdownStartRef.current;
  drawBackground(ctx, loop, game, now);
  drawMallets(ctx, loop, game);

  if (elapsed < COUNTDOWN_DURATION) {
    const value = 3 - Math.floor(elapsed / 1000);
    renderer.drawCountdown(ctx, value, elapsed, consts);
    if (value !== loop.lastCountdownSound) {
      loop.lastCountdownSound = value;
      sound.countdown();
    }
  } else if (elapsed < COUNTDOWN_DURATION + GO_DISPLAY_DURATION) {
    renderer.drawCountdown(ctx, 0, elapsed, consts);
    if (loop.lastCountdownSound !== 0) {
      loop.lastCountdownSound = 0;
      sound.go();
    }
  } else {
    refs.phaseRef.current = 'playing';
    if (config.bgmEnabled) sound.bgmStart();
  }
};

/** 試合を止めたまま、幕を重ねて描く */
export const runPaused = (ctx: Ctx, loop: GameLoopContext, game: GameState, now: number): void => {
  drawBackground(ctx, loop, game, now);
  renderer.drawEffectZones(ctx, game.effects, now, loop.consts);
  drawItemGuide(ctx, loop, game, now);
  drawItemsAndPucks(ctx, loop, game, game.pucks, now);
  drawMallets(ctx, loop, game);
  renderer.drawPauseOverlay(ctx, loop.consts);
};

/** 強打の直後、動きを止めて衝撃波を広げる */
export const runHitStop = (ctx: Ctx, loop: GameLoopContext, game: GameState, now: number): void => {
  const { hitStop } = loop;
  hitStop.framesRemaining--;
  hitStop.shockwaveRadius += SHOCKWAVE_SPEED;
  if (hitStop.framesRemaining <= 0) hitStop.active = false;

  drawBackground(ctx, loop, game, now);
  renderer.drawEffectZones(ctx, game.effects, now, loop.consts);
  drawItemGuide(ctx, loop, game, now);
  drawItemsAndPucks(ctx, loop, game, game.pucks, now);
  drawScaledMallets(ctx, loop, game, now);
  renderer.drawParticles(ctx, game.particles);
  renderer.drawShockwave(ctx, hitStop);
};

/** ゴールの演出を続けるか（決着のゴールでは、結果画面へ進むまで試合を再開しない） */
export const isShowingGoal = (loop: GameLoopContext, effect: GoalEffect, now: number): boolean =>
  now - effect.time < loop.consts.TIMING.GOAL_EFFECT || loop.resultTimerId !== null;

/** スローモーションでパックを見せたあと、揺れと破片を出して得点を表示する */
export const runGoalEffect = (
  ctx: Ctx, loop: GameLoopContext, game: GameState, effect: GoalEffect, now: number
): void => {
  const { consts, goalSlowMotionMs, particles, refs } = loop;
  const elapsed = now - effect.time;
  const isSlowMotion = elapsed < goalSlowMotionMs;
  if (!isSlowMotion && !effect.isBurstDone) {
    effect.isBurstDone = true;
    triggerShake(refs, GOAL_SHAKE_INTENSITY, GOAL_SHAKE_DURATION);
    addGoalParticles(Math.random, game.particles, particles.goal, effect.scorer, consts.CANVAS);
  }

  drawBackground(ctx, loop, game, now);
  if (isSlowMotion) {
    const pucks = effect.pucks ?? [];
    const scoredPuck = pucks[0];
    if (scoredPuck) {
      scoredPuck.x += scoredPuck.vx * GOAL_SLOW_MOTION_SCALE;
      scoredPuck.y += scoredPuck.vy * GOAL_SLOW_MOTION_SCALE;
    }
    drawItemsAndPucks(ctx, loop, game, pucks, now);
    drawScaledMallets(ctx, loop, game, now);
    renderer.drawParticles(ctx, game.particles);
    renderer.drawVignette(ctx, consts, 0.5);
  } else {
    renderer.drawParticles(ctx, game.particles);
    renderer.drawGoalEffect(ctx, { ...effect, time: effect.time + goalSlowMotionMs }, now, consts);
  }
  if (effect.reactions) {
    renderer.drawReaction(ctx, effect.reactions.cpu, 'cpu', elapsed, consts);
    renderer.drawReaction(ctx, effect.reactions.player, 'player', elapsed, consts);
  }
};
