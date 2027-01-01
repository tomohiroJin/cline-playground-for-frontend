/**
 * 1回の挑戦（ラン）の結果
 *
 * 結果画面に出す値はすべて、挑戦中の状態から導く。
 */
import { listInsightNames } from './insight-service';
import { findPerk } from './upgrade-service';
import { ComboState } from './combo-service';
import { STAGE_REWARD_CHOICES } from '../config/story';
import { SURVEY_RECORDS } from '../config/survey-records';
import { Player } from '../types/player';
import { DeepestRecord } from '../types/game-state';
import { StageNumber, StageRewardHistory } from '../types/stage';

export interface RunResult {
  /** 到達したステージ */
  stage: StageNumber;
  /** 全ステージを突破したか */
  cleared: boolean;
  /** 経過時間（ms） */
  time: number;
  level: number;
  killCount: number;
  maxCombo: number;
  /** 選んだステージ報酬の名前（選んだ順） */
  rewards: string[];
  /** 習得した特性の名前 */
  perks: string[];
  /** 選んだ調査の成果の名前 */
  insights: string[];
  /** この挑戦で読んだ調査記録の数 */
  surveyCount: number;
  /** これまでの挑戦も含めて読んだ調査記録の数（結末はこれで決まる） */
  knownRecordCount: number;
  /** 称号（全ステージを突破したときだけ） */
  titles: string[];
}

interface RunState {
  player: Player;
  stage: StageNumber;
  cleared: boolean;
  time: number;
  combo: ComboState;
  rewards: readonly StageRewardHistory[];
}

/** 突破のしかたに応じた称号 */
const getTitles = ({ player, stage }: RunState): string[] => {
  const titles: string[] = [];
  if (player.damageTaken === 0) titles.push('無傷の踏破');
  // 最深部の番人は必ず倒すので、ほかの層を拾った鍵だけで抜けたかを見る
  if (player.bossKills <= 1) titles.push('影の潜行者（最深部のほかは番人を倒さず突破）');
  if (player.bossKills >= stage) titles.push('核の破壊者（全ステージのボスを撃破）');
  if (player.knownRecords.length >= SURVEY_RECORDS.length) titles.push('調査完了（すべての調査記録を回収）');
  return titles;
};

export const createRunResult = (run: RunState): RunResult => ({
  stage: run.stage,
  cleared: run.cleared,
  time: run.time,
  level: run.player.level,
  killCount: run.player.killCount,
  maxCombo: run.combo.maxCombo,
  rewards: run.rewards.flatMap(({ reward }) =>
    STAGE_REWARD_CHOICES.filter(({ type }) => type === reward).map(({ label }) => label)
  ),
  perks: run.player.perks.flatMap(id => findPerk(id)?.name ?? []),
  insights: listInsightNames(run.player),
  surveyCount: run.player.surveyLog.length,
  knownRecordCount: run.player.knownRecords.length,
  titles: run.cleared ? getTitles(run) : [],
});

/** より深くまで進んだ記録か（突破 → ステージ → 撃破数の順に比べる） */
export const isDeeper = (next: DeepestRecord, current: DeepestRecord | undefined): boolean => {
  if (!current) return true;
  if (next.cleared !== current.cleared) return next.cleared;
  if (next.stage !== current.stage) return next.stage > current.stage;
  return next.killCount > current.killCount;
};
