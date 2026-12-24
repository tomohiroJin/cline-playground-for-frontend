/**
 * 灰燼の城壁 - 遠征の道のり（結果画面の振り返り。Issue #219 候補4）
 *
 * 遊ぶ人に意味のある振り返りだけを作る: どの層まで行き、どこで潰え、砦がどれだけ残り、
 * 敵を何体倒したか。開発用の集計（run-summary.ts）は使わない。
 */
import { LIFE_INITIAL } from '../domain/combat/combat-state';
import type { ExpeditionState } from '../domain/expedition/expedition-state';

/** held = 守り切った／fallen = そこで潰えた／unreached = 届かなかった */
export type JourneyStatus = 'held' | 'fallen' | 'unreached';

export interface JourneyRow {
  tier: number;
  name: string;
  status: JourneyStatus;
  /** 守り切った層だけ: 決着した時点の砦の体力（次の層へ向かう前の回復は含まない） */
  lifeLeft?: number;
}

export interface ExpeditionJourney {
  rows: JourneyRow[];
  /** 遠征で倒した敵の合計。数を持たない決着が1つでもあれば undefined（半端な数を見せない） */
  enemiesDefeated?: number;
}

export const expeditionJourney = (exp: ExpeditionState): ExpeditionJourney => {
  const rows = exp.stages.map((stage, index): JourneyRow => {
    const result = exp.stageResults[index];
    const base = { tier: stage.tier, name: stage.name };
    if (!result) return { ...base, status: 'unreached' };
    return result.won ? { ...base, status: 'held', lifeLeft: result.lifeLeft } : { ...base, status: 'fallen' };
  });
  const counts = exp.stageResults.map((result) => result.enemiesDefeated);
  const isCountComplete = counts.length > 0 && counts.every((count) => count !== undefined);
  return {
    rows,
    enemiesDefeated: isCountComplete ? counts.reduce<number>((sum, count) => sum + (count ?? 0), 0) : undefined,
  };
};

const STATUS_TEXT: Record<JourneyStatus, string> = {
  held: '守り切った',
  fallen: '潰えた',
  unreached: '届かず',
};

export const journeyRowText = (row: JourneyRow): string => {
  const life = row.lifeLeft === undefined ? '' : `（砦 ${row.lifeLeft} / ${LIFE_INITIAL}）`;
  return `層${row.tier} ${row.name}: ${STATUS_TEXT[row.status]}${life}`;
};

export const defeatedText = (count: number): string => `倒した敵: ${count}体`;
