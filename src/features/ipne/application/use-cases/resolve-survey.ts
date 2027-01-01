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
import { getSurveySpeed } from '../../domain/services/insight-service';
import { closeSeal, createSeal, getPulse, openSeal } from '../../domain/services/layer-feature';
import { manhattanDistance } from '../../domain/services/geometry-service';
import { Enemy } from '../../domain/types/enemy';
import { Wall } from '../../domain/types/gimmicks';
import { Player } from '../../domain/types/player';
import { StageConfig } from '../../domain/types/stage';
import { SurveyPoint, SurveyState } from '../../domain/types/survey';
import { GameMap } from '../../domain/types/world';
import { spawnReinforcements } from './enemy-spawner';

const { survey, enemyAi, layer } = GAME_BALANCE;
const PROGRESS_PER_TICK = enemyAi.updateIntervalMs / survey.durationMs;

export interface ResolveSurveyInput {
  player: Player;
  points: SurveyPoint[];
  enemies: Enemy[];
  map: GameMap;
  walls: Wall[];
  stageConfig: StageConfig;
  currentTime: number;
  random: RandomProvider;
  idGenerator: IdGenerator;
}

export type SurveyEvent =
  | { type: 'alarm'; point: SurveyPoint }
  /** まねた光に触れた */
  | { type: 'decoy'; point: SurveyPoint }
  | {
    type: 'completed';
    point: SurveyPoint;
    /** 読めるようになった記録 */
    recordId?: string;
    /** そのステージの地点をすべて調べ終えたか */
    isStageComplete: boolean;
  };

export interface ResolveSurveyResult {
  player: Player;
  points: SurveyPoint[];
  enemies: Enemy[];
  /** 道が塞がったり開いたりした後の地図（変わらなければ同じ参照） */
  map: GameMap;
  events: SurveyEvent[];
}

const isNear = (point: SurveyPoint, player: Player): boolean => manhattanDistance(point, player) <= survey.reach;

/** 1回分だけ進めた地点（変わらなければ同じ参照を返す） */
const advancePoint = (point: SurveyPoint, player: Player, step: number): SurveyPoint => {
  if (point.state === SurveyState.DONE) return point;
  if (!isNear(point, player)) {
    return point.state === SurveyState.SURVEYING ? { ...point, state: SurveyState.PAUSED } : point;
  }
  const progress = Math.min(1, point.progress + step);
  return { ...point, progress, state: progress >= 1 ? SurveyState.DONE : SurveyState.SURVEYING };
};

/** 記録と成果を受け取る。層の全部を調べ終えたら全回復する */
const completePoint = (
  { player, stageConfig }: ResolveSurveyInput, point: SurveyPoint, points: readonly SurveyPoint[]
): { player: Player; event: SurveyEvent } => {
  const record = getNextSurveyRecord(stageConfig.stage, player.surveyLog, player.knownRecords);
  const isStageComplete = points.every(({ state, isDecoy }) => isDecoy || state === SurveyState.DONE);
  const learned = record ? {
    surveyLog: [...player.surveyLog, record.id],
    knownRecords: player.knownRecords.includes(record.id) ? player.knownRecords : [...player.knownRecords, record.id],
  } : {};
  const healed = isStageComplete ? healPlayer(player, player.maxHp) : player;
  return {
    player: { ...healed, ...learned, pendingInsights: player.pendingInsights + 1 },
    event: { type: 'completed', point, recordId: record?.id, isStageComplete },
  };
};

/** 調べ終えた地点と、時間の過ぎた地点の道を開ける */
const openFinishedSeals = (
  points: SurveyPoint[], map: GameMap, currentTime: number
): { points: SurveyPoint[]; map: GameMap } => {
  const isFinished = ({ seal, state }: SurveyPoint): boolean =>
    seal !== undefined && (state === SurveyState.DONE || currentTime >= seal.until);
  if (!points.some(isFinished)) return { points, map };
  return {
    points: points.map(point => (isFinished(point) ? { ...point, seal: undefined } : point)),
    map: points.reduce((opened, point) => (point.seal && isFinished(point) ? openSeal(opened, point.seal) : opened), map),
  };
};

/** 立っている地点を1回分進め、始まり・偽物・完了の結果を返す */
const progressPoints = (input: ResolveSurveyInput): ResolveSurveyResult => {
  const { player, points, enemies, map, stageConfig, currentTime } = input;
  const decoy = points.find(point => point.isDecoy && isNear(point, player));
  if (decoy) {
    return {
      player, map, points: points.filter(point => point !== decoy),
      enemies: [...enemies, ...spawnReinforcements(input)], events: [{ type: 'decoy', point: decoy }],
    };
  }

  const isBeating = getPulse(stageConfig.feature, currentTime).isBeating;
  const step = PROGRESS_PER_TICK * getSurveySpeed(player) * (isBeating ? layer.pulseSurveySpeed : 1);
  const advanced = points.map(point => advancePoint(point, player, step));
  // 調査地点は別々の部屋にあるので、一度に変わるのは多くて1か所
  const index = advanced.findIndex((point, i) => point !== points[i]);
  if (index === -1) return { player, points, enemies, map, events: [] };

  const point = advanced[index];
  if (points[index].state === SurveyState.UNTOUCHED) {
    const seal = stageConfig.feature === 'seal' ? createSeal(map, point, enemies, currentTime) : undefined;
    const sealedMap = seal ? closeSeal(map, seal) : map;
    return {
      player, map: sealedMap,
      points: seal ? advanced.map(other => (other === point ? { ...point, seal } : other)) : advanced,
      // 塞いだ後の地図で敵を出すので、敵も一緒に閉じ込められる
      enemies: [...enemies, ...spawnReinforcements({ ...input, map: sealedMap })],
      events: [{ type: 'alarm', point }],
    };
  }
  if (point.state !== SurveyState.DONE) return { player, points: advanced, enemies, map, events: [] };
  const completed = completePoint(input, point, advanced);
  return { player: completed.player, points: advanced, enemies, map, events: [completed.event] };
};

export const resolveSurvey = (input: ResolveSurveyInput): ResolveSurveyResult => {
  const result = progressPoints(input);
  return { ...result, ...openFinishedSeals(result.points, result.map, input.currentTime) };
};
