// 車を画面なしで走らせる、測定用の運転手
//
// 線を正確にたどるので、人よりうまい。タイムを「人にとっての難しさ」とは読まない。
// 物理・ラップ・残り時間は、画面と同じ関数（orchestrator と campaign-tick）で進める。

import type { InputState } from '../../application/ports/input-port';
import { createOrchestrator } from '../../application/game-orchestrator';
import { executeCampaignTick } from '../../application/use-cases/campaign-tick';
import { startCampaignStage } from '../../application/use-cases/start-campaign-stage';
import type { Player } from '../../domain/player/types';
import type { CampaignDifficulty } from '../../domain/race/difficulty';
import { applyDifficulty } from '../../domain/race/difficulty';
import { applyBranchTiming, type BranchSide, type Stage } from '../../domain/race/stage';
import type { StageRank } from '../../domain/race/rank';
import { normalizeAngle } from '../../domain/shared/math-utils';
import type { Point } from '../../domain/shared/types';
import { COURSES } from '../../domain/track/course';
import { getTrackInfo } from '../../domain/track/track';
import { createTestOrchestratorConfig } from './test-factories';

const FRAME_MS = 1000 / 60;
const CAMPAIGN_SPEED = 3.2;
/** これだけ走っても終わらなければ打ち切る */
const MAX_FRAMES = 60 * 300;
/** 内側の線が道の中心から離れる距離。ビーチの砂（44 より外）を踏まない */
const INSIDE_MARGIN = 36;
const NO_INPUT: InputState = { left: false, right: false, handbrake: false };

/** 1フレームごとに、車の様子から操作を決める */
export type Driver = (player: Player) => InputState;
/** コースを渡すと、そのコースの運転手を作る */
export type CreateDriver = (points: readonly Point[]) => Driver;

/** 目標の点へ向ける操作 */
const steerTo = (p: Player, target: Point): InputState => {
  const diff = normalizeAngle(Math.atan2(target.y - p.y, target.x - p.x) - p.angle);
  return { left: diff < -0.04, right: diff > 0.04, handbrake: false };
};

/** 点の列を、ほぼ同じ間隔の細かい点に分ける */
const subdivide = (points: readonly Point[], spacing: number): Point[] =>
  points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length];
    const count = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / spacing));
    return Array.from({ length: count }, (_, k) => ({
      x: a.x + (b.x - a.x) * k / count, y: a.y + (b.y - a.y) * k / count,
    }));
  });

const insideLines = new Map<readonly Point[], Point[]>();

/** 道の中心から margin 以内で、輪ゴムのように縮めた線（曲がりの内側を通る） */
const createInsideLine = (points: readonly Point[], margin: number): Point[] => {
  const cached = insideLines.get(points);
  if (cached) return cached;
  let line = subdivide(points, 12);
  for (let round = 0; round < 400; round++) {
    line = line.map((_, i) => {
      const prev = line[(i + line.length - 1) % line.length];
      const next = line[(i + 1) % line.length];
      const middle = { x: (prev.x + next.x) / 2, y: (prev.y + next.y) / 2 };
      const { dist, pt } = getTrackInfo(middle.x, middle.y, points, margin);
      if (dist <= margin) return middle;
      const scale = margin / dist;
      return { x: pt.x + (middle.x - pt.x) * scale, y: pt.y + (middle.y - pt.y) * scale };
    });
  }
  insideLines.set(points, line);
  return line;
};

/** 線の上の、少し先の点を追う */
const followLine = (line: readonly Point[], lookahead: number): Driver => {
  let index = -1;
  const distanceTo = (p: Player, i: number) => Math.hypot(line[i].x - p.x, line[i].y - p.y);
  return (p) => {
    // 道が近くで折り返す所で反対側へ飛ばないよう、今の位置の前だけを探す
    const candidates = index < 0 ? line.map((_, i) => i) : Array.from({ length: 12 }, (_, k) => (index + k) % line.length);
    index = candidates.reduce((best, i) => (distanceTo(p, i) < distanceTo(p, best) ? i : best));
    return steerTo(p, line[(index + lookahead) % line.length]);
  };
};

/** 何も押さない */
export const createIdleDriver: CreateDriver = () => () => NO_INPUT;

/** 道の真ん中を走る */
export const createCenterDriver: CreateDriver = points => followLine(subdivide(points, 12), 4);

/** 曲がりの内側を攻める */
export const createInsideDriver: CreateDriver = points => followLine(createInsideLine(points, INSIDE_MARGIN), 4);

/** 曲がる時に短いドリフトを混ぜる（押す長さと間隔は、人の指でできる範囲） */
export const createDriftDriver: CreateDriver = (points) => {
  const follow = createInsideDriver(points);
  let held = 0;
  let rest = 0;
  return (p) => {
    const input = follow(p);
    const turning = input.left || input.right;
    rest = Math.max(0, rest - 1);
    if (held === 0 && (!turning || rest > 0)) return input;
    held = turning && held < 8 ? held + 1 : 0;
    if (held === 0) rest = 30;
    return { ...input, handbrake: held > 0 };
  };
};

export interface StageRun {
  readonly kind: 'cleared' | 'time_up' | 'unfinished';
  /** 終わった時の経過時間（秒） */
  readonly timeSec: number;
  readonly rank?: StageRank;
  /** 残り時間がいちばん少なくなった時の秒数 */
  readonly leastRemainingSec: number;
}

/** ステージを1回走る */
export const runStage = (
  base: Stage, createDriver: CreateDriver, difficulty: CampaignDifficulty = 'NORMAL', side?: BranchSide,
): StageRun => {
  const stage = applyDifficulty(side ? applyBranchTiming(base, side) : base, difficulty);
  const { raceConfig, runtime: initialRuntime } = startCampaignStage({
    stage, livesRemaining: 3, baseSpeed: CAMPAIGN_SPEED, chosenBranch: side,
  });
  const course = COURSES[raceConfig.courseIndex];
  const drive = createDriver(course.points);
  const orchestrator = createOrchestrator(createTestOrchestratorConfig({
    raceConfig,
    course,
    input: {
      getPlayerInput: () => drive(orchestrator.getState().players[0]),
      getDraftInput: () => ({ left: false, right: false, confirm: false }),
      clearDraftInput: () => {},
    },
  }));
  let now = Date.now() + 10_000;
  orchestrator.update(now); // カウントダウンを終える

  let runtime = initialRuntime;
  let flags = 0;
  let leastRemainingSec = Infinity;
  for (let i = 0; i < MAX_FRAMES; i++) {
    now += FRAME_MS;
    orchestrator.update(now);
    const player = orchestrator.getState().players[0];
    const { runtime: next, outcome } = executeCampaignTick({
      runtime, prevCheckpointFlags: flags, currentCheckpointFlags: player.checkpointFlags,
      hasCrossedFinishLine: player.lap > raceConfig.maxLaps, dt: 1 / 60,
    });
    runtime = next;
    flags = player.checkpointFlags;
    leastRemainingSec = Math.min(leastRemainingSec, runtime.timeRemainingSec);
    if (outcome.kind === 'cleared') return { kind: 'cleared', timeSec: outcome.goalTimeSec, rank: outcome.rank, leastRemainingSec };
    if (outcome.kind === 'time_up') return { kind: 'time_up', timeSec: runtime.elapsedSec, leastRemainingSec };
  }
  return { kind: 'unfinished', timeSec: runtime.elapsedSec, leastRemainingSec };
};
