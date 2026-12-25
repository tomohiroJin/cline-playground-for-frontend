/**
 * フィールド/アイテムのアンロック状態の保存・読み込み
 */
import { createInitialUnlockState, type UnlockState } from '../../domain/unlock';

const STORAGE_KEY = 'ah_unlock_state';

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === 'string');

/** 型ガード: UnlockState の構造を検証する（後から足した normalWins は見ない） */
const isUnlockState = (value: unknown): value is UnlockState => {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    isStringArray(candidate.unlockedFields) &&
    isStringArray(candidate.unlockedItems) &&
    typeof candidate.totalWins === 'number'
  );
};

/** アンロック状態を読み込む（形の違うデータは初期値に戻す） */
export function getUnlockState(): UnlockState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : undefined;
    if (isUnlockState(parsed)) {
      const { normalWins, ...state } = parsed;
      return typeof normalWins === 'number' ? { ...state, normalWins } : state;
    }
  } catch {
    // 読み込み失敗時はデフォルト値
  }
  return createInitialUnlockState();
}

/** アンロック状態を保存する */
export function saveUnlockState(state: UnlockState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
