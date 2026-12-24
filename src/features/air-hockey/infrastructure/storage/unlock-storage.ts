/**
 * フィールド/アイテムのアンロック状態の保存・読み込み
 */
import { createInitialUnlockState, type UnlockState } from '../../domain/unlock';

const STORAGE_KEY = 'ah_unlock_state';

/** アンロック状態を読み込む */
export function getUnlockState(): UnlockState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // 読み込み失敗時はデフォルト値
  }
  return createInitialUnlockState();
}

/** アンロック状態を保存する */
export function saveUnlockState(state: UnlockState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
