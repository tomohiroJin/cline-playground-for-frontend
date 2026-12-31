/**
 * 調査を進めるユースケース
 *
 * 地点の隣か上に立っている間だけ進む。始めた瞬間に警報で敵が現れ、終えると記録と報酬が手に入る。
 */
import { GAME_BALANCE } from '../../domain/config/game-balance';
import { getNextSurveyRecord } from '../../domain/config/survey-records';
import { healPlayer } from '../../domain/entities/player';
import { IdGenerator } from '../../domain/ports/id-generator';
import { RandomProvider } from '../../domain/ports/random-provider';
import { manhattanDistance } from '../../domain/services/geometry-service';
import { Enemy } from '../../domain/types/enemy';
import { Wall } from '../../domain/types/gimmicks';
import { Player } from '../../domain/types/player';
import { StageConfig } from '../../domain/types/stage';
import { SurveyPoint, SurveyState } from '../../domain/types/survey';
import { GameMap } from '../../domain/types/world';
import { spawnReinforcements } from './enemy-spawner';

const { survey, enemyAi } = GAME_BALANCE;
const PROGRESS_PER_TICK = enemyAi.updateIntervalMs / survey.durationMs;

export interface ResolveSurveyInput {
  player: Player;
  points: SurveyPoint[];
  enemies: Enemy[];
  map: GameMap;
  walls: Wall[];
  stageConfig: StageConfig;
  pendingLevelPoints: number;
  currentTime: number;
  random: RandomProvider;
  idGenerator: IdGenerator;
}

export type SurveyEvent =
  | { type: 'alarm'; point: SurveyPoint }
  | {
    type: 'completed';
    point: SurveyPoint;
    /** 読めるようになった記録 */
    recordId?: string;
    reward: 'upgrade' | 'heal';
    /** そのステージの地点をすべて調べ終えたか */
    isStageComplete: boolean;
  };

export interface ResolveSurveyResult {
  player: Player;
  points: SurveyPoint[];
  enemies: Enemy[];
  pendingLevelPoints: number;
  events: SurveyEvent[];
}

/** 1回分だけ進めた地点（変わらなければ同じ参照を返す） */
const advancePoint = (point: SurveyPoint, player: Player): SurveyPoint => {
  if (point.state === SurveyState.DONE) return point;
  if (manhattanDistance(point, player) > survey.reach) {
    return point.state === SurveyState.SURVEYING ? { ...point, state: SurveyState.PAUSED } : point;
  }
  const progress = Math.min(1, point.progress + PROGRESS_PER_TICK);
  return { ...point, progress, state: progress >= 1 ? SurveyState.DONE : SurveyState.SURVEYING };
};

const completePoint = (
  { player, pendingLevelPoints, stageConfig }: ResolveSurveyInput, point: SurveyPoint, points: readonly SurveyPoint[]
): { player: Player; pendingLevelPoints: number; event: SurveyEvent } => {
  const record = getNextSurveyRecord(stageConfig.stage, player.surveyLog);
  const canUpgrade = player.level + pendingLevelPoints < stageConfig.maxLevel;
  const isStageComplete = points.every(({ state }) => state === SurveyState.DONE);
  const healAmount = isStageComplete ? player.maxHp : canUpgrade ? 0 : survey.healAtMaxLevel;
  return {
    player: { ...healPlayer(player, healAmount), surveyLog: record ? [...player.surveyLog, record.id] : player.surveyLog },
    pendingLevelPoints: pendingLevelPoints + (canUpgrade ? 1 : 0),
    event: { type: 'completed', point, recordId: record?.id, reward: canUpgrade ? 'upgrade' : 'heal', isStageComplete },
  };
};

export const resolveSurvey = (input: ResolveSurveyInput): ResolveSurveyResult => {
  const { player, enemies, pendingLevelPoints } = input;
  const advanced = input.points.map(point => advancePoint(point, player));
  // 調査地点は別々の部屋にあるので、一度に変わるのは多くて1か所
  const index = advanced.findIndex((point, i) => point !== input.points[i]);
  if (index === -1) return { player, points: input.points, enemies, pendingLevelPoints, events: [] };

  const point = advanced[index];
  if (input.points[index].state === SurveyState.UNTOUCHED) {
    return {
      player, points: advanced, pendingLevelPoints,
      enemies: [...enemies, ...spawnReinforcements(input)],
      events: [{ type: 'alarm', point }],
    };
  }
  if (point.state !== SurveyState.DONE) return { player, points: advanced, enemies, pendingLevelPoints, events: [] };
  const completed = completePoint(input, point, advanced);
  return {
    player: completed.player, points: advanced, enemies,
    pendingLevelPoints: completed.pendingLevelPoints, events: [completed.event],
  };
};
