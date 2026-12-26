import { PuzzleImage, PuzzleRecord, Theme, ThemeId, compareRank } from '../types';
import { ArtworkStatus, RoomCollection, CuratorGoal, CollectionSummary } from './types';
import { MedalRecord } from '../puzzle/services/challenge-evaluator';
import {
  countQualifyingClears,
  describeClearCondition,
  getUnlockedThemeIds,
} from '../theme/theme-unlock-service';

/**
 * 1作品（imageId）について、全難易度のレコードを最良値へ集約する。
 * 収蔵判定は clearCount > 0。表示名は image.alt を流用する。
 */
export const aggregateByArtwork = (
  image: PuzzleImage,
  records: readonly PuzzleRecord[],
  medals: readonly MedalRecord[] = []
): ArtworkStatus => {
  const mine = records.filter(r => r.imageId === image.id && r.clearCount > 0);
  const base = {
    imageId: image.id,
    title: image.alt,
    filename: image.filename,
    achievements: mine
      .map(r => ({ division: r.division, rank: r.bestRank }))
      .sort((a, b) => a.division - b.division),
    medals: medals
      .filter(m => m.imageId === image.id)
      .sort((a, b) => a.division - b.division),
  };

  if (mine.length === 0) {
    return { ...base, isCollected: false, bestScore: 0, clearCount: 0 };
  }

  const bestScore = Math.max(...mine.map(r => r.bestScore));
  const bestRank = mine
    .map(r => r.bestRank)
    .reduce((best, cur) => (compareRank(cur, best) > 0 ? cur : best));
  const bestTime = Math.min(...mine.map(r => r.bestTime));
  const moves = mine.map(r => r.bestMoves).filter((m): m is number => m !== null);
  const bestMoves = moves.length > 0 ? Math.min(...moves) : undefined;
  const clearCount = mine.reduce((sum, r) => sum + r.clearCount, 0);
  const lastClearDate = mine
    .map(r => r.lastClearDate)
    .reduce((latest, cur) => (cur > latest ? cur : latest));

  return {
    ...base,
    isCollected: true,
    bestRank,
    bestScore,
    bestTime,
    bestMoves,
    clearCount,
    lastClearDate,
  };
};

/** 未開館室の解放条件文言を生成する */
const buildUnlockHint = (
  theme: Theme,
  progress: { readonly totalClears: number; readonly records: readonly PuzzleRecord[] }
): string => {
  const cond = theme.unlockCondition;
  if (cond.type === 'clearCount') {
    const rest = Math.max(0, cond.count - countQualifyingClears(cond, progress));
    return `あと ${rest} 回で開館（${describeClearCondition(cond)}）`;
  }
  if (cond.type === 'themesClear') {
    return '全展示室で1点以上収蔵すると開館';
  }
  return '';
};

/**
 * 展示室ごとの収蔵状況を構築する。
 * 解放の判定は theme-unlock-service に任せる。
 */
export const buildRoomCollections = (
  themes: readonly Theme[],
  records: readonly PuzzleRecord[],
  totalClears: number,
  medals: readonly MedalRecord[] = [],
  keptThemeIds: readonly ThemeId[] = []
): RoomCollection[] => {
  const unlocked = getUnlockedThemeIds(themes, { totalClears, records, keptThemeIds });

  return themes.map(theme => {
    const isUnlocked = unlocked.has(theme.id);
    const artworks = theme.images.map(img => aggregateByArtwork(img, records, medals));
    const collectedCount = artworks.filter(a => a.isCollected).length;
    return {
      themeId: theme.id,
      name: theme.name,
      description: theme.description,
      isUnlocked,
      unlockHint: isUnlocked ? undefined : buildUnlockHint(theme, { totalClears, records }),
      collectedCount,
      totalCount: theme.images.length,
      artworks,
    };
  });
};

/** 全展示室の収蔵状況から名誉学芸員の進捗を評価する */
export const evaluateCuratorGoal = (
  rooms: readonly RoomCollection[]
): CuratorGoal => {
  const artworks = rooms.flatMap(room => room.artworks);
  const total = artworks.length;
  const collected = artworks.filter(a => a.isCollected).length;
  const appraised3star = artworks.filter(a => a.bestRank === '★★★').length;
  return {
    collected,
    appraised3star,
    total,
    isHonorary: total > 0 && appraised3star === total,
  };
};

/** 収蔵目録ビュー向けの集約全体を構築する */
export const buildCollectionSummary = (
  themes: readonly Theme[],
  records: readonly PuzzleRecord[],
  totalClears: number,
  medals: readonly MedalRecord[] = [],
  keptThemeIds: readonly ThemeId[] = []
): CollectionSummary => {
  const rooms = buildRoomCollections(themes, records, totalClears, medals, keptThemeIds);
  return { rooms, goal: evaluateCuratorGoal(rooms) };
};
