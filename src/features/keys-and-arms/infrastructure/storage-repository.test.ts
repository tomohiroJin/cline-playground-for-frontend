import { createLocalStorageRepository } from './storage-repository';
import type { GameStorageRepository } from '../application/ports/storage';
import { EMPTY_RECORDS } from '../domain/records';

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

  describe('遊んだ記録', () => {
    const records = { bestLoop: 4, trueEnd: true, noDamageLoops: 2, maxCombo: 11 };

    it('保存した記録を、作り直したリポジトリで読める', () => {
      repo.setRecords(records);
      expect(createLocalStorageRepository().getRecords()).toEqual(records);
    });

    it('ハイスコアだけの古い保存データでは、ハイスコアを引き継ぎ、記録は空になる', () => {
      localStorage.setItem('kaG', '54321');
      expect(repo.getHighScore()).toBe(54321);
      expect(repo.getRecords()).toEqual(EMPTY_RECORDS);
    });

    it('記録を保存しても、ハイスコアは変わらない', () => {
      localStorage.setItem('kaG', '54321');
      repo.setRecords(records);
      expect(localStorage.getItem('kaG')).toBe('54321');
    });

    it.each(['{', 'null', '3', '{"bestLoop":"x","trueEnd":1,"noDamageLoops":-1,"maxCombo":1.5}'])(
      '壊れたデータ %s は空の記録として読む', raw => {
        localStorage.setItem('kaG-records', raw);
        expect(repo.getRecords()).toEqual(EMPTY_RECORDS);
      });
  });
});
