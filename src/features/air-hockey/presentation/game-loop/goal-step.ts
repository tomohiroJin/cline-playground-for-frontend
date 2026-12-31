/**
 * 得点の記録と、決着したときの結果画面への移動
 */
import { pickGoalReactions } from '../../domain/goal-reaction';
import { recordDeficit } from '../../domain/match-stats';
import type { GameState } from '../../domain/types';
import type { GameLoopContext } from './context';
import type { GoalResult } from './pucks-step';

/** ゴールの演出を見せてから、結果画面へ進む */
const scheduleResult = (loop: GameLoopContext, winner: 'player' | 'cpu', now: number): void => {
  const { callbacks, consts, refs, sound } = loop;
  refs.statsRef.current.matchDuration = now - refs.matchStartRef.current;
  loop.resultTimerId = setTimeout(() => {
    callbacks.setWinner(winner);
    callbacks.setScreen('result');
    sound.bgmStop();
    loop.resultTimerId = null;
  }, consts.TIMING.GOAL_EFFECT);
};

/** 得点を数え、音・演出・コンボ・フィーバーに反映する */
export const applyGoal = (loop: GameLoopContext, game: GameState, { scored, pucks }: GoalResult, now: number): void => {
  const { callbacks, config, refs, sound } = loop;
  const { winScore, playerReaction, cpuReaction } = config;
  const scores = refs.scoreRef.current;
  const scoredBy = scored === 'cpu' ? 'player' : 'cpu';

  if (scoredBy === 'player') {
    scores.p++;
  } else {
    scores.c++;
    recordDeficit(refs.statsRef.current, scores);
  }
  callbacks.setScores({ ...scores });
  if (scoredBy === 'player') {
    sound.goal();
  } else {
    sound.lose();
  }

  // 打った瞬間に入ったときは、一瞬の停止を挟まずにゴールの演出へ進む（入ったパックが消えて見えるため）
  loop.hitStop.active = false;

  const isMatchOver = Math.max(scores.p, scores.c) >= winScore;
  game.goalEffect = {
    scorer: scored,
    time: now,
    pucks,
    reactions: playerReaction && cpuReaction
      ? pickGoalReactions(Math.random, { player: playerReaction, cpu: cpuReaction, scoredBy, isMatchOver })
      : undefined,
  };

  if (game.combo.lastScorer === scoredBy) {
    game.combo.count++;
  } else {
    game.combo.count = 1;
    game.combo.lastScorer = scoredBy;
  }

  game.fever = { active: false, lastGoalTime: now, extraPucks: 0 };
  if (config.bgmEnabled) {
    sound.bgmSetTempo(1.0);
  }
  if (isMatchOver) {
    scheduleResult(loop, scores.p >= winScore ? 'player' : 'cpu', now);
  }
};
