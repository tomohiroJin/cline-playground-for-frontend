/**
 * 見た物語のリポジトリ
 *
 * 一度見た（または飛ばした）物語を次から飛ばすために、物語の番号を残す。
 */
import { StoragePort } from './storage-port';

const SEEN_STORIES_KEY = 'aqs_seen_stories';

export class SeenStoryRepository {
  constructor(private readonly storage: StoragePort) {}

  /** その物語を見たことがあるか */
  has(storyNumber: number): boolean {
    return this.loadAll().includes(storyNumber);
  }

  /** 見た物語として残す */
  add(storyNumber: number): void {
    if (this.has(storyNumber)) return;
    this.storage.set(SEEN_STORIES_KEY, [...this.loadAll(), storyNumber]);
  }

  /** 見た物語の番号（壊れたデータは、まだ見ていないものとして扱う） */
  private loadAll(): number[] {
    const data = this.storage.get<number[]>(SEEN_STORIES_KEY);
    return Array.isArray(data) ? data : [];
  }
}
