import { SeenStoryRepository } from './seen-story-repository';
import { InMemoryStorageAdapter } from './test-helpers/in-memory-storage-adapter';

describe('SeenStoryRepository', () => {
  it('残した物語だけを、見たものとして返す', () => {
    const storage = new InMemoryStorageAdapter();
    new SeenStoryRepository(storage).add(1);
    new SeenStoryRepository(storage).add(4);
    const repo = new SeenStoryRepository(storage);
    expect([1, 2, 4].map(n => repo.has(n))).toEqual([true, false, true]);
  });

  it('同じ物語を何度見ても1つだけ残す', () => {
    const storage = new InMemoryStorageAdapter();
    const repo = new SeenStoryRepository(storage);
    repo.add(1);
    repo.add(1);
    expect(storage.get('aqs_seen_stories')).toEqual([1]);
  });

  it('壊れたデータは、まだ見ていないものとして扱い、書き直せる', () => {
    const storage = new InMemoryStorageAdapter();
    storage.set('aqs_seen_stories', 'broken');
    const repo = new SeenStoryRepository(storage);
    expect(repo.has(1)).toBe(false);
    repo.add(1);
    expect(repo.has(1)).toBe(true);
  });
});
