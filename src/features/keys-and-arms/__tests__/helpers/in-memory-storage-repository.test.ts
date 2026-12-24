import { createInMemoryStorageRepository } from './in-memory-storage-repository';
import type { GameStorageRepository } from '../../application/ports/storage';

describe('InMemoryStorageRepository', () => {
  let repo: GameStorageRepository;

  beforeEach(() => {
    repo = createInMemoryStorageRepository();
  });

  describe('getHighScore', () => {
    it('初期値は0を返す', () => {
      expect(repo.getHighScore()).toBe(0);
    });

    it('保存した値を取得できる', () => {
      // Arrange
      repo.setHighScore(5000);

      // Act & Assert
      expect(repo.getHighScore()).toBe(5000);
    });
  });

  describe('setHighScore', () => {
    it('ハイスコアを保存できる', () => {
      // Act
      repo.setHighScore(12345);

      // Assert
      expect(repo.getHighScore()).toBe(12345);
    });

    it('ハイスコアを上書きできる', () => {
      // Arrange
      repo.setHighScore(100);

      // Act
      repo.setHighScore(200);

      // Assert
      expect(repo.getHighScore()).toBe(200);
    });
  });
});
