/**
 * buildRecordScore のスコア記録ロジックのテスト
 *
 * とくに「スコアはベストでないが time/moves が改善した再クリア」で
 * bestTime/bestMoves が正しく更新されることを保証する（回帰防止）。
 */
import { buildRecordScore, PuzzleRecordStorage } from './storage-port';
import { PuzzleRecord } from '../../domain/types';

/** テスト用のインメモリ PuzzleRecord ストレージ */
const createMemoryStorage = (): Pick<PuzzleRecordStorage, 'get' | 'save'> & {
  records: Map<string, PuzzleRecord>;
} => {
  const records = new Map<string, PuzzleRecord>();
  const keyOf = (imageId: string, division: number) => `${imageId}:${division}`;
  return {
    records,
    get: (imageId, division) => records.get(keyOf(imageId, division)),
    save: (record) => {
      records.set(keyOf(record.imageId, record.division), record);
    },
  };
};

describe('buildRecordScore', () => {
  it('初回クリアはベストスコアとして全フィールドを記録する', () => {
    const storage = createMemoryStorage();
    const recordScore = buildRecordScore(storage);

    const result = recordScore('img', 3, 1000, '★★★', 50, 20);

    expect(result.isBestScore).toBe(true);
    const saved = storage.get('img', 3)!;
    expect(saved.bestScore).toBe(1000);
    expect(saved.bestTime).toBe(50);
    expect(saved.bestMoves).toBe(20);
    expect(saved.clearCount).toBe(1);
  });

  it('スコアはベストでなくても time/moves が改善していれば最良値を更新する', () => {
    const storage = createMemoryStorage();
    const recordScore = buildRecordScore(storage);

    // 1回目: 高スコアだが遅い・手数多い
    recordScore('img', 3, 1000, '★★★', 80, 40);
    // 2回目: スコアは低いが、より速く・少ない手数でクリア
    const result = recordScore('img', 3, 500, '★★☆', 30, 15);

    expect(result.isBestScore).toBe(false);
    const saved = storage.get('img', 3)!;
    // ベストスコアと評価は維持
    expect(saved.bestScore).toBe(1000);
    expect(saved.bestRank).toBe('★★★');
    // time/moves は改善が反映される
    expect(saved.bestTime).toBe(30);
    expect(saved.bestMoves).toBe(15);
    // クリア回数は加算
    expect(saved.clearCount).toBe(2);
  });

  it('スコア非ベストかつ time/moves も悪化した場合は最良値を維持する', () => {
    const storage = createMemoryStorage();
    const recordScore = buildRecordScore(storage);

    recordScore('img', 3, 1000, '★★★', 30, 15);
    recordScore('img', 3, 500, '★★☆', 90, 50);

    const saved = storage.get('img', 3)!;
    expect(saved.bestTime).toBe(30);
    expect(saved.bestMoves).toBe(15);
    expect(saved.clearCount).toBe(2);
  });

  it('点の付け方が変わる前の高得点より低くても、上がったランクは記録する', () => {
    const storage = createMemoryStorage();
    const recordScore = buildRecordScore(storage);

    recordScore('img', 2, 2990, '★☆☆', 5, 4);
    const result = recordScore('img', 2, 2900, '★★★', 16, 6);

    expect(result.isBestScore).toBe(false);
    expect(storage.get('img', 2)).toMatchObject({ bestScore: 2990, bestRank: '★★★' });
  });

  it('ベストスコアを更新しても、前に取った上のランクは下げない', () => {
    const storage = createMemoryStorage();
    const recordScore = buildRecordScore(storage);

    recordScore('img', 10, 41000, '★★★', 900, 220);
    recordScore('img', 10, 42000, '★★☆', 800, 1500);

    expect(storage.get('img', 10)).toMatchObject({ bestScore: 42000, bestRank: '★★★' });
  });
});
