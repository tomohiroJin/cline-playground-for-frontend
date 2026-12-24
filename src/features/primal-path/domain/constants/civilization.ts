/**
 * 文明に関する定数
 */
import type { CivType, CivTypeExt } from '../types/common';

/** 文明タイプ一覧 */
export const CIV_TYPES: readonly CivType[] = Object.freeze(['tech', 'life', 'rit']);

/** 文明キーマッピング */
export const CIV_KEYS: Readonly<Record<CivType, 'cT' | 'cL' | 'cR'>> = Object.freeze({
  tech: 'cT', life: 'cL', rit: 'cR',
});

/** 文明カラー */
export const TC: Readonly<Record<CivTypeExt, string>> = Object.freeze({
  tech: '#f08050', life: '#50e090', rit: '#d060ff', bal: '#e0c060',
});

/** 文明名 */
export const TN: Readonly<Record<CivTypeExt, string>> = Object.freeze({
  tech: '技術', life: '生活', rit: '儀式', bal: '調和',
});
