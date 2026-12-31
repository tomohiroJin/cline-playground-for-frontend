/**
 * 灰燼の城壁 - 踏破の記録の保存（Issue #460）
 *
 * 新しいキーに保存し、これまでの保存データ（遊んだ記録・説明の既読）には触れない。
 */
import { withRouteCleared, type RouteRecords } from '../../domain/expedition/route-record';
import type { StageDefinition } from '../../domain/expedition/stage-definition';

const ROUTE_RECORDS_KEY = 'ashen-rampart:route-records-v1';

const isLife = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

export const readRouteRecords = (): RouteRecords => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(ROUTE_RECORDS_KEY) ?? '{}');
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, number] => isLife(entry[1]))
    );
  } catch (e) {
    console.error('踏破の記録の読み込みに失敗しました', e);
    return {};
  }
};

/** 保存の直前に読み直して重ねる（別のタブで付いた印を消さない） */
export const saveRouteCleared = (stages: readonly StageDefinition[], lifeLeft: number): void => {
  try {
    localStorage.setItem(
      ROUTE_RECORDS_KEY,
      JSON.stringify(withRouteCleared(readRouteRecords(), stages, lifeLeft))
    );
  } catch (e) {
    console.error('踏破の記録の保存に失敗しました', e);
  }
};
