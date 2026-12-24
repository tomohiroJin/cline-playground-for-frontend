import { createLocalStorageRepository } from './storage-repository';
import type { GameStorageRepository } from '../application/ports/storage';

describe('LocalStorageRepository', () => {
  let repo: GameStorageRepository;

  beforeEach(() => {
    localStorage.clear();
    repo = createLocalStorageRepository();
  });

  describe('getHighScore', () => {
    it('localStorage に値がない場合は0を返す', () => {
      expect(repo.getHighScore()).toBe(0);
    });

    it('localStorage の値を読み取る', () => {
      // Arrange
      localStorage.setItem('kaG', '9999');

      // Act & Assert
      expect(repo.getHighScore()).toBe(9999);
    });

    it('不正な値の場合は0を返す', () => {
      // Arrange
      localStorage.setItem('kaG', 'invalid');

      // Act & Assert
      expect(repo.getHighScore()).toBe(0);
    });
  });

  describe('setHighScore', () => {
    it('localStorage に値を保存する', () => {
      // Act
      repo.setHighScore(7777);

      // Assert
      expect(localStorage.getItem('kaG')).toBe('7777');
    });
  });
});
