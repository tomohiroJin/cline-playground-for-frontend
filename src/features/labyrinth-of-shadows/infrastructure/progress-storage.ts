import { JOURNAL } from '../domain/journal-text';

const STORAGE_KEY = 'labyrinth_of_shadows_progress';

/** 章の進み具合。遊びの強さには影響しない */
export interface Progress {
  /** 第一章を一度でも抜けたか */
  readonly chapterCleared: boolean;
  /** 読んだ手記の番号 */
  readonly notes: readonly number[];
}

export const EMPTY_PROGRESS: Progress = { chapterCleared: false, notes: [] };

const isNoteId = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < JOURNAL.length;

/** 壊れた値や古い値が入っていても、読める分だけを使う */
export const loadProgress = (): Progress => {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (typeof raw !== 'object' || raw === null) return EMPTY_PROGRESS;
    const { chapterCleared, notes } = raw as Record<string, unknown>;
    return {
      chapterCleared: chapterCleared === true,
      notes: Array.isArray(notes) ? [...new Set(notes.filter(isNoteId))] : [],
    };
  } catch {
    return EMPTY_PROGRESS;
  }
};

export const saveProgress = (progress: Progress): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // 保存できなくても遊べるようにする（容量不足・プライベートブラウズ）
  }
};
