/**
 * 迷宮の残響 - LocalStorageAdapter
 *
 * StoragePort の実装。localStorage を使ったメタデータの永続化を担当する。
 * localStorage 利用不可時は静かに失敗し、アプリケーションの動作を妨げない。
 */
import type { StoragePort } from '../../application/ports/storage-port';
import type { MetaState } from '../../domain/models/meta-state';

/** メタデータの localStorage キー */
export const META_KEY = 'labyrinth-echo-save';

/** オーディオ設定の localStorage キー */
export const AUDIO_SETTINGS_KEY = 'labyrinth-echo-audio-settings';

/**
 * MetaState のスキーマバリデーション
 *
 * 最低限の型チェックで破損データを弾く。
 */
const isValidMetaState = (data: unknown): data is MetaState => {
  if (typeof data !== 'object' || data === null) return false;
  const d = data as Record<string, unknown>;
  return (
    typeof d.runs === 'number' &&
    typeof d.escapes === 'number' &&
    typeof d.kp === 'number' &&
    typeof d.bestFloor === 'number' &&
    typeof d.totalEvents === 'number' &&
    typeof d.totalDeaths === 'number' &&
    Array.isArray(d.unlocked) &&
    Array.isArray(d.endings) &&
    Array.isArray(d.clearedDifficulties)
  );
};

/** localStorage を使った StoragePort 実装 */
export class LocalStorageAdapter implements StoragePort {
  /** メタデータを保存する */
  async saveMeta(meta: MetaState): Promise<void> {
    try {
      localStorage.setItem(META_KEY, JSON.stringify(meta));
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error('[LocalStorageAdapter.saveMeta]', msg);
    }
  }

  /** メタデータを読み込む。データがない場合や破損している場合は null を返す */
  async loadMeta(): Promise<MetaState | null> {
    try {
      const raw = localStorage.getItem(META_KEY);
      if (raw === null) return null;

      const parsed: unknown = JSON.parse(raw);
      if (!isValidMetaState(parsed)) {
        console.error('[LocalStorageAdapter.loadMeta]', 'スキーマバリデーション失敗');
        return null;
      }
      return parsed;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error('[LocalStorageAdapter.loadMeta]', msg);
      return null;
    }
  }
}
