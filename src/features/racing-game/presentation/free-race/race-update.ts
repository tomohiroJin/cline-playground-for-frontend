// 自由対戦の1フレーム分の進行

import { collectPlayerInputs, type PlayerInput } from '../../application/collect-player-inputs';
import { computeAllCardEffects, isSlipstreaming } from '../../domain/card/card-effect';
import { clearActiveEffects } from '../../domain/card/deck';
import { updateConfetti, updateParticles, updateSparks } from '../../domain/effect/effect-update';
import {
  detectDriftBonus, detectFastestLap, detectHeatBoost, detectNearMiss, detectOvertake, detectPhotoFinish,
} from '../../domain/highlight/event-detector';
import { getSummary } from '../../domain/highlight/highlight';
import { getHeatBoost, updateHeat } from '../../domain/player/heat';
import { movePlayer, toMoveInput } from '../../domain/player/player';
import type { Player } from '../../domain/player/types';
import { allCheckpointsPassed, updateCheckpoints } from '../../domain/race/checkpoint';
import { handleCollision } from '../../domain/race/collision';
import { GAME, RACE_TIMING } from '../../domain/race/constants';
import { getRaceProgress, measureGap } from '../../domain/race/race-progress';
import { distance, min } from '../../domain/shared/math-utils';
import { getCourseEffect, getSegmentFriction, getSegmentSpeedModifier } from '../../domain/track/course-effect';
import { getTrackInfo } from '../../domain/track/track';
import type { CourseEffect, TrackInfo } from '../../domain/track/types';
import { soundEngine } from '../../infrastructure/audio/sound-engine';
import { CANVAS, RENDER } from '../../infrastructure/renderer/constants';
import { createDriftSmoke, createParticle, createSpark } from '../../infrastructure/renderer/effect-factory';
import { hasDrafted, startDrafts, updateDraft } from './race-draft';
import { applyHighlight, type DraftTrigger, type RaceControls, type RaceResults, type RaceSession } from './race-session';

/** ハイライト通知を出しておく時間（ms） */
const NOTIFICATION_MS = 1200;

/** 1フレームの間だけ使う値と、その中で起きたこと */
interface RaceFrame {
  readonly inputs: readonly PlayerInput[];
  readonly raceTime: number;
  readonly courseEffect: CourseEffect;
  readonly draftTriggers: DraftTrigger[];
  finished: boolean;
}

const addCollisionParticles = (session: RaceSession, x: number, y: number): void => {
  for (let i = 0; i < RENDER.particleCount; i++) session.particles.push(createParticle(x, y, i));
  session.particles = session.particles.slice(-RENDER.maxParticles);
  session.shake = 5;
};

/** コースの状態とカードの効果を反映して車を動かす */
const moveCar = (session: RaceSession, frame: RaceFrame, p: Player, i: number) => {
  const { players, course, demo } = session;
  const pts = course.points;
  const track = getTrackInfo(p.x, p.y, pts, GAME.TRACK_WIDTH);
  const friction = getSegmentFriction(frame.courseEffect, track.seg, pts.length, track.dist, GAME.TRACK_WIDTH);
  const spdMod = getSegmentSpeedModifier(frame.courseEffect, track.seg, pts.length);

  const rival = players.length >= 2 ? players[1 - i] : undefined;
  const cards = computeAllCardEffects(p.activeCards, {
    elapsedSec: p.cardElapsed,
    slipstreaming: rival !== undefined && isSlipstreaming(p, rival),
  });

  const input = frame.inputs[i];
  const { player: moved, trackInfo, wallHit, wallStage } = movePlayer(
    p, (session.baseSpeed * friction + spdMod) * cards.speedMul, pts, GAME.TRACK_WIDTH,
    toMoveInput(input.handbrake, input.rot, cards, frame.courseEffect.driftAngleBonus),
  );

  if (wallHit) {
    if (!demo) soundEngine.wallStaged(wallStage);
    addCollisionParticles(session, moved.x, moved.y);
    session.shake = wallStage === 1 ? 1 : wallStage === 2 ? 2 : 4;
  }
  if (moved.drift.active) {
    for (let s = 0; s < 2; s++) session.particles.push(createDriftSmoke(moved.x, moved.y, moved.angle));
    session.particles = session.particles.slice(-RENDER.maxParticles);
  }

  // 壁や相手に近いほど HEAT がたまり、たまると加速する
  const rivalDistance = rival ? distance(moved.x, moved.y, rival.x, rival.y) : Infinity;
  const heat = updateHeat(
    moved.heat, trackInfo.dist, rivalDistance, 1 / 60, cards.heatGainMul, GAME.TRACK_WIDTH, GAME.COLLISION_DIST,
  );
  const heatBoost = getHeatBoost(heat);
  const speed = heatBoost > 0 ? Math.min(1, moved.speed + heatBoost * 0.1) : moved.speed;
  return { player: { ...moved, speed, heat }, trackInfo };
};

const detectCarHighlights = (
  session: RaceSession, { raceTime }: RaceFrame, p: Player, i: number, wallDistance: number,
): void => {
  applyHighlight(session, detectDriftBonus(session.highlights, p.drift, i, p.lap, raceTime));
  applyHighlight(session, detectHeatBoost(session.highlights, p.heat, i, p.lap, raceTime));
  applyHighlight(session, detectNearMiss(session.highlights, wallDistance, GAME.TRACK_WIDTH, 1 / 60, i, p.lap, raceTime));
};

/** 全チェックポイントを通って最初の区間へ入ったら1周 */
const hasCompletedLap = ({ course }: RaceSession, before: Player, { seg }: TrackInfo): boolean =>
  seg === 0 &&
  before.lastSeg > course.points.length - 5 &&
  allCheckpointsPassed(before.checkpointFlags, course.checkpointCoords.length);

/** 1周した時の処理。before は動かす前の車、p は動かした後の車 */
const completeLap = (
  session: RaceSession, controls: RaceControls, frame: RaceFrame, before: Player, p: Player, i: number,
): Player => {
  const { demo, maxLaps, mode } = session;
  if (!demo && !before.isCpu) {
    soundEngine.lap();
    session.lapAnnouncement = { text: 'LAP ' + (before.lap + 1), startTime: session.raceNow() };
  }
  const lapTime = before.lapStart > 0 ? session.raceNow() - before.lapStart : 0;
  p.lapTimes.push(lapTime);
  const next: Player = {
    ...p, lap: p.lap + 1, checkpointFlags: 0, lapStart: session.raceNow(), activeCards: [], shieldCount: 0,
  };
  if (!demo) {
    applyHighlight(session, detectFastestLap(session.highlights, lapTime, i, next.lap - 1, frame.raceTime));
  }
  session.decks[i] = clearActiveEffects(session.decks[i]);

  if (next.lap > maxLaps) {
    if (!demo && !controls.winner.current) {
      controls.winner.current = before.name;
      frame.finished = true;
      soundEngine.stopEngine();
      soundEngine.finish();
    }
    return next;
  }

  const trigger = { playerIndex: i, lap: next.lap - 1 };
  if (!demo && maxLaps > 1 && controls.cardsEnabled.current && mode !== 'solo' && !hasDrafted(session, trigger)) {
    frame.draftTriggers.push(trigger);
  }
  if (next.lap === maxLaps && !demo && !before.isCpu) soundEngine.finalLap();
  return next;
};

/** 1台分の1フレーム */
const updateCar = (
  session: RaceSession, controls: RaceControls, frame: RaceFrame, before: Player, i: number,
): Player => {
  const { course, demo, maxLaps } = session;
  const { player: moved, trackInfo } = moveCar(session, frame, before, i);
  if (!demo) detectCarHighlights(session, frame, moved, i, trackInfo.dist);

  const checkpoint = updateCheckpoints(moved, course.checkpointCoords, GAME.CHECKPOINT_RADIUS);
  if (checkpoint.newCheckpointPassed && !before.isCpu && !demo) soundEngine.checkpoint();

  let p = checkpoint.player;
  if (trackInfo.seg !== before.lastSeg) {
    if (hasCompletedLap(session, before, trackInfo)) {
      p = completeLap(session, controls, frame, before, p, i);
      // 走り終えた車は、区間と進み具合を更新しない
      if (p.lap > maxLaps) return p;
    }
    p.lastSeg = trackInfo.seg;
  }
  p.progress = (p.lap - 1) * course.points.length + trackInfo.seg;
  return p;
};

/** 車どうしの衝突 */
const collideCars = (session: RaceSession): void => {
  const { players, demo } = session;
  const col = handleCollision(players[0], players[1], GAME.COLLISION_DIST);
  if (!col) return;
  if (!demo) soundEngine.collision();
  players[0] = col.player1;
  players[1] = col.player2;
  const angle = Math.atan2(players[1].y - players[0].y, players[1].x - players[0].x);
  session.sparks.push(createSpark(col.contactPoint.x, col.contactPoint.y, angle, '#fff'));
  addCollisionParticles(session, col.contactPoint.x, col.contactPoint.y);
};

/** 2台の進み具合を記録し、その値を返す */
const recordProgress = ({ players, course, maxLaps, progressSamples }: RaceSession, timeMs: number): number[] =>
  players.map((p, i) => {
    const pts = course.points;
    const progress = p.lap > maxLaps
      ? maxLaps * pts.length
      : getRaceProgress(p, getTrackInfo(p.x, p.y, pts, GAME.TRACK_WIDTH), pts);
    progressSamples[i].push({ progress, timeMs });
    return progress;
  });

/** 全車を1フレーム走らせる */
const runCars = (session: RaceSession, controls: RaceControls, frame: RaceFrame): void => {
  const { demo } = session;
  if (!demo) {
    if (!session.engineOn) {
      soundEngine.startEngine();
      session.engineOn = true;
    }
    const [p1, p2] = session.players;
    soundEngine.updateEngine(p2 ? (p1.speed + p2.speed) / 2 : p1.speed);
  }

  session.players = session.players.map((p, i) => updateCar(session, controls, frame, p, i));
  if (session.players.length < 2) return;

  if (!demo) {
    const positions = recordProgress(session, frame.raceTime);
    for (let i = 0; i < 2; i++) {
      applyHighlight(session, detectOvertake(session.highlights, positions, i, session.players[i].lap, frame.raceTime));
    }
  }
  collideCars(session);
};

const updateEffects = (session: RaceSession): void => {
  session.particles = updateParticles(session.particles);
  session.sparks = updateSparks(session.sparks);
  updateConfetti(session.confetti, CANVAS.HEIGHT);

  const { notifications } = session;
  const now = session.gameNow();
  for (let n = notifications.length - 1; n >= 0; n--) {
    notifications[n].displayTime = now - notifications[n].startTime;
    if (notifications[n].displayTime > NOTIFICATION_MS) notifications.splice(n, 1);
  }
};

const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);

/** 勝った車がゴールした時の、負けた車との差（ms） */
const measureFinishGap = (session: RaceSession, winnerIndex: number, raceTime: number): number => {
  const loser = session.progressSamples[1 - winnerIndex].at(-1);
  return measureGap(session.progressSamples[winnerIndex], loser?.progress ?? 0, raceTime);
};

/** 車ごとのタイムと差をまとめる */
const createResults = (session: RaceSession, raceTime: number): RaceResults => {
  const { players, maxLaps } = session;
  const winnerIndex = Math.max(0, players.findIndex(p => p.lap > maxLaps));
  const winnerTime = sum(players[winnerIndex].lapTimes);
  const loser = players[1 - winnerIndex];
  // 同時にゴールした時だけ、負けた車にも本当のタイムがある
  const loserTime = loser && (loser.lap > maxLaps
    ? sum(loser.lapTimes)
    : winnerTime + measureFinishGap(session, winnerIndex, raceTime));

  return {
    winnerIndex,
    gapMs: loserTime === undefined ? null : Math.abs(loserTime - winnerTime),
    racers: players.map((p, i) => ({
      name: p.name,
      color: p.color,
      isCpu: p.isCpu,
      isFinished: p.lap > maxLaps,
      timeMs: i === winnerIndex ? winnerTime : loserTime!,
      lapTimes: [...p.lapTimes],
      fastestLapMs: p.lapTimes.length > 0 ? min(p.lapTimes) : null,
    })),
  };
};

/** 結果をまとめて画面へ渡す */
const finishRace = (session: RaceSession, controls: RaceControls, raceTime: number): void => {
  controls.setPhase('result');
  const results = createResults(session, raceTime);
  if (results.racers.length >= 2) {
    const times = results.racers.map(r => r.timeMs);
    applyHighlight(session, detectPhotoFinish(session.highlights, times, session.maxLaps, raceTime));
  }

  const highlights = session.players.flatMap((p, i) =>
    p.isCpu ? [] : [{ name: p.name, summary: getSummary(session.highlights, i) }]);
  const [p1] = results.racers;
  controls.onFinish(results, highlights, p1.isFinished ? p1.timeMs : null);
  session.isRunning = false;
};

/** 1フレーム進める */
export const updateRace = (session: RaceSession, controls: RaceControls): void => {
  const { demo, course } = session;
  const paused = controls.paused.current;
  session.syncClocks(paused, controls.phase.current === 'draft');
  if (paused || !session.isRunning) return;
  if (demo && Date.now() - session.demoStart > RACE_TIMING.DEMO) {
    controls.onDemoEnd();
    return;
  }

  if (controls.phase.current === 'draft' && session.draft.active) {
    updateDraft(session, controls);
    return;
  }

  // カウントダウン中は車を動かさない
  if (controls.phase.current === 'countdown' && !demo) {
    if (session.gameNow() - session.countdownStart >= RACE_TIMING.COUNTDOWN && session.raceStart === 0) {
      session.raceStart = session.raceNow();
      controls.setPhase('race');
      soundEngine.go();
      session.players = session.players.map(p => ({ ...p, lapStart: session.raceNow() }));
    }
    return;
  }

  const inputs = collectPlayerInputs(
    session.players, controls.keys.current, controls.touch.current, session.mode, demo, session.cpuSkill, course.points,
  );
  session.players = session.players.map((p, i) => ({ ...p, angle: p.angle + inputs[i].turnRate }));

  const frame: RaceFrame = {
    inputs,
    raceTime: session.raceStart > 0 ? session.raceNow() - session.raceStart : 0,
    courseEffect: getCourseEffect(course.deco),
    draftTriggers: [],
    finished: false,
  };
  if (controls.phase.current === 'race' || demo) runCars(session, controls, frame);

  updateEffects(session);

  if (frame.finished) finishRace(session, controls, frame.raceTime);
  else startDrafts(session, controls, frame.draftTriggers);
};
