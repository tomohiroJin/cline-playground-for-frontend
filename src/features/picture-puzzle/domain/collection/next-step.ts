/**
 * 完成の後に示す「次の1枚」
 *
 * 目標をいくつも並べると読みにくいので、いちばん近いものを1つだけ選ぶ。
 */
import { PuzzleImage, PuzzleRecord, Theme, ThemeId } from '../types';
import {
  countQualifyingClears,
  getUnlockedThemeIds,
  UnlockProgress,
} from '../theme/theme-unlock-service';

/** 完成の後に示す目標と、次に遊ぶ作品 */
export interface NextStep {
  readonly goal: string;
  /** 次に遊ぶ作品（すべて★★★で収蔵していれば undefined） */
  readonly artwork?: PuzzleImage;
}

export interface NextStepInput {
  readonly themes: readonly Theme[];
  /** いま完成させた作品 */
  readonly imageId: string;
  /** この完成を記録する前の進み具合 */
  readonly before: UnlockProgress;
  /** この完成を記録した後の進み具合 */
  readonly after: UnlockProgress;
}

const isCollected = (records: readonly PuzzleRecord[], imageId: string): boolean =>
  records.some(r => r.imageId === imageId && r.clearCount > 0);

const hasTopRank = (records: readonly PuzzleRecord[], imageId: string): boolean =>
  records.some(r => r.imageId === imageId && r.bestRank === '★★★');

const quoteNames = (themes: readonly Theme[]): string => themes.map(t => `「${t.name}」`).join('');

/** 未開館の展示室について、開館までの残りを言葉にする */
const describeOpening = (
  { name, unlockCondition: condition }: Theme,
  themes: readonly Theme[],
  progress: UnlockProgress
): string => {
  const prefix = `「${name}」の開館まで、あと`;
  if (condition.type === 'clearCount') {
    const rest = condition.count - countQualifyingClears(condition, progress);
    const { minDivision } = condition;
    return `${prefix}${rest}回${minDivision ? `（${minDivision}×${minDivision}以上）` : ''}`;
  }
  const required: readonly ThemeId[] = condition.type === 'themesClear' ? condition.themeIds : [];
  const rest = themes.filter(
    t => required.includes(t.id) && !t.images.some(i => isCollected(progress.records, i.id))
  );
  return `${prefix}${rest.length}室（各展示室で1点以上収蔵）`;
};

const describeTopRankGoal = (images: readonly PuzzleImage[], records: readonly PuzzleRecord[]) => {
  const rest = images.filter(i => !hasTopRank(records, i.id)).length;
  return rest > 0 ? `全作品の★★★まで、あと${rest}点` : '全作品を★★★で収蔵しました';
};

/** 完成の後に示す目標を1つと、次に遊ぶ作品を決める */
export const decideNextStep = ({ themes, imageId, before, after }: NextStepInput): NextStep => {
  const { records } = after;
  const openBefore = getUnlockedThemeIds(themes, before);
  const openAfter = getUnlockedThemeIds(themes, after);
  const openThemes = themes.filter(t => openAfter.has(t.id));
  const openedNow = openThemes.filter(t => !openBefore.has(t.id));
  const currentTheme = openThemes.filter(t => t.images.some(i => i.id === imageId));

  // 開いたばかりの展示室 → 今の展示室 → ほかの展示室の順に、まだ収蔵していない作品を探す
  const candidates = [...openedNow, ...currentTheme, ...openThemes].flatMap(t => t.images);
  const artwork =
    candidates.find(i => !isCollected(records, i.id)) ??
    candidates.find(i => i.id !== imageId && !hasTopRank(records, i.id));

  const decideGoal = (): string => {
    if (openedNow.length > 0) return `${quoteNames(openedNow)}が開館しました`;
    const rest = currentTheme.flatMap(t => t.images).filter(i => !isCollected(records, i.id));
    if (rest.length > 0) return `${quoteNames(currentTheme)}の収蔵まで、あと${rest.length}点`;
    const nextTheme = themes.find(t => !openAfter.has(t.id));
    if (nextTheme) return describeOpening(nextTheme, themes, after);
    return describeTopRankGoal(themes.flatMap(t => t.images), records);
  };

  return { goal: decideGoal(), artwork };
};

/** 最後に解いた作品（一覧に無い作品の記録は数えない） */
export const findLatestArtwork = (
  themes: readonly Theme[],
  records: readonly PuzzleRecord[]
): PuzzleImage | undefined => {
  const images = new Map(themes.flatMap(t => t.images).map(image => [image.id, image]));
  const latest = records
    .filter(r => r.clearCount > 0 && images.has(r.imageId))
    .reduce<PuzzleRecord | undefined>(
      (best, r) => (!best || r.lastClearDate > best.lastClearDate ? r : best),
      undefined
    );
  return latest && images.get(latest.imageId);
};
