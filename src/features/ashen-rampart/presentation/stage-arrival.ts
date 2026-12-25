/**
 * 灰燼の城壁 - ステージの来方（純粋関数。Issue #244）
 *
 * 敵の体力の合計が序盤と後半のどちらに寄るかと、それぞれに来る敵の種類。
 * 台本（`waves`）から導出し、別に宣言しない（予告が台本と食い違わない）。
 * 序盤と後半の境目は、型（rush / late）を裏付ける `EARLY_WINDOW_TICKS` と同じにする。
 */
import { EARLY_WINDOW_TICKS, earlyHpShareOf } from '../domain/expedition/stage-difficulty';
import { ENEMY_IDS, getEnemySpec } from '../domain/combat/enemies';
import type { WaveDefinition } from '../domain/combat/waves';
import type { StageDefinition } from '../domain/expedition/stage-definition';

export interface StageArrival {
  /** 序盤に来る敵の体力の割合（%、整数） */
  earlyPercent: number;
  /** 後半に来る敵の体力の割合（%。序盤と足して 100） */
  latePercent: number;
  /** 序盤に来る敵の種類（`ENEMY_IDS` の順・重複なし） */
  earlyEnemyIds: string[];
  /** 後半に来る敵の種類（同上） */
  lateEnemyIds: string[];
}

const enemyIdsOf = (waves: readonly WaveDefinition[]): string[] => {
  const present = new Set(waves.flatMap((wave) => wave.entries.map((entry) => entry.enemyId)));
  return ENEMY_IDS.filter((id) => present.has(id));
};

export const stageArrivalOf = (waves: readonly WaveDefinition[]): StageArrival => {
  const earlyPercent = Math.round(earlyHpShareOf(waves) * 100);
  return {
    earlyPercent,
    latePercent: 100 - earlyPercent,
    earlyEnemyIds: enemyIdsOf(waves.filter((wave) => wave.startTick < EARLY_WINDOW_TICKS)),
    lateEnemyIds: enemyIdsOf(waves.filter((wave) => wave.startTick >= EARLY_WINDOW_TICKS)),
  };
};

const namesOf = (ids: readonly string[]): string => ids.map((id) => getEnemySpec(id).name).join('・');

/** 絵の読み上げ: 「序盤 85%（俊足・群れ）、後半 15%（雑兵）」 */
export const arrivalText = (arrival: StageArrival): string =>
  `敵の体力の割合: 序盤 ${arrival.earlyPercent}%（${namesOf(arrival.earlyEnemyIds)}）、` +
  `後半 ${arrival.latePercent}%（${namesOf(arrival.lateEnemyIds)}）`;

/** 結果画面の振り返り: 「涸れ沢は、敵が序盤から速く来る面だった」 */
export const arrivalReviewText = (stage: StageDefinition): string =>
  stage.tempo === 'rush'
    ? `${stage.name}は、敵が序盤から速く来る面だった`
    : `${stage.name}は、敵が後半に重く来る面だった`;
