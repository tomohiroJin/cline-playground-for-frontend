/**
 * テーマアンロックサービス
 *
 * テーマのアンロック条件を評価するドメインサービス。
 * Strategy パターンで各条件の評価ロジックを分離する。
 */
import { UnlockCondition, PuzzleRecord, Theme, ThemeId } from '../types';

/** アンロック判定に必要なコンテキスト */
export interface UnlockContext {
  readonly totalClears: number;
  readonly records: readonly PuzzleRecord[];
  readonly themeImageIds: ReadonlyMap<ThemeId, readonly string[]>;
}

/** 解放条件に数えるクリア数。minDivision があれば、その分割数以上の記録だけを合計する */
export const countQualifyingClears = (
  condition: Extract<UnlockCondition, { type: 'clearCount' }>,
  context: Pick<UnlockContext, 'totalClears' | 'records'>
): number => {
  const { minDivision } = condition;
  if (minDivision === undefined) return context.totalClears;
  return context.records
    .filter(r => r.division >= minDivision)
    .reduce((sum, r) => sum + r.clearCount, 0);
};

/** アンロック条件の評価戦略 */
interface UnlockStrategy {
  evaluate(condition: UnlockCondition, context: UnlockContext): boolean;
}

/** always: 常にアンロック */
const alwaysStrategy: UnlockStrategy = {
  evaluate: () => true,
};

/** clearCount: クリア数で判定 */
const clearCountStrategy: UnlockStrategy = {
  evaluate: (condition, context) => {
    if (condition.type !== 'clearCount') return false;
    return countQualifyingClears(condition, context) >= condition.count;
  },
};

/** themesClear: 指定テーマのクリアで判定 */
const themesClearStrategy: UnlockStrategy = {
  evaluate: (condition, context) => {
    if (condition.type !== 'themesClear') return false;
    return condition.themeIds.every(themeId => {
      const imageIds = context.themeImageIds.get(themeId);
      if (!imageIds || imageIds.length === 0) return false;
      return imageIds.some(imgId =>
        context.records.some(r => r.imageId === imgId && r.clearCount > 0)
      );
    });
  },
};

/** 条件タイプと戦略のマッピング */
const strategies: Record<UnlockCondition['type'], UnlockStrategy> = {
  always: alwaysStrategy,
  clearCount: clearCountStrategy,
  themesClear: themesClearStrategy,
};

/**
 * テーマがアンロック済みか判定する
 */
export const isThemeUnlocked = (
  condition: UnlockCondition,
  context: UnlockContext
): boolean => {
  const strategy = strategies[condition.type];
  return strategy.evaluate(condition, context);
};

/** 解放状況の計算に使う、利用者の進み具合 */
export interface UnlockProgress {
  readonly totalClears: number;
  readonly records: readonly PuzzleRecord[];
  /** 条件が変わる前に解放していたテーマ。今の条件を満たさなくても開いたままにする */
  readonly keptThemeIds?: readonly ThemeId[];
}

/** 解放済みのテーマを求める */
export const getUnlockedThemeIds = (
  themes: readonly Theme[],
  { totalClears, records, keptThemeIds = [] }: UnlockProgress
): ReadonlySet<ThemeId> => {
  const context: UnlockContext = {
    totalClears,
    records,
    themeImageIds: new Map(themes.map(theme => [theme.id, theme.images.map(img => img.id)])),
  };
  return new Set(
    themes
      .filter(t => keptThemeIds.includes(t.id) || isThemeUnlocked(t.unlockCondition, context))
      .map(t => t.id)
  );
};

/** 解放条件を言葉で表す（例: 3×3以上を5回クリア） */
export const describeClearCondition = (
  condition: Extract<UnlockCondition, { type: 'clearCount' }>
): string => {
  const { count, minDivision } = condition;
  return minDivision === undefined
    ? `${count}回クリア`
    : `${minDivision}×${minDivision}以上を${count}回クリア`;
};

/** 2026-12-26 より前の解放条件（難易度を問わない累計クリア数） */
const LEGACY_CLEAR_COUNTS: Partial<Record<ThemeId, number>> = {
  'sea-and-sky': 5,
  'four-seasons': 10,
};

/** 以前の条件で解放済みだったテーマを求める（ミステリーなど条件が同じテーマは含めない） */
export const getLegacyUnlockedThemeIds = (totalClears: number): ThemeId[] =>
  (Object.entries(LEGACY_CLEAR_COUNTS) as [ThemeId, number][])
    .filter(([, count]) => totalClears >= count)
    .map(([themeId]) => themeId);
