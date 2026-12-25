/**
 * IPNE BGMモジュールのテスト
 */

import {
  playBgm,
  stopBgm,
  pauseBgm,
  resumeBgm,
  getCurrentBgmType,
  isBgmPlaying,
  updateBgmSettings,
  resetBgmState,
  playTitleBgm,
  playGameBgm,
  playClearJingle,
  playGameOverJingle,
  playStageGameBgm,
  playBossBgm,
} from '../bgm';
import { enableAudio, resetAudioContext } from '../audio-context';
import { BgmType } from '../../../domain/types/audio';

describe('bgm', () => {
  beforeEach(() => {
    resetAudioContext();
    resetBgmState();
  });

  describe('playBgm / stopBgm', () => {
    it('BGMを再生・停止できる', () => {
      // AudioContextがない状態でもエラーにならない
      expect(() => playBgm(BgmType.TITLE)).not.toThrow();
      expect(() => stopBgm()).not.toThrow();
    });
  });

  describe('再生中の曲からの切り替え', () => {
    const notes: { type: string; stop: jest.Mock }[] = [];

    class FakeAudioContext {
      state = 'running';
      currentTime = 0;
      destination = {};
      close = jest.fn();
      createOscillator() {
        const note = { type: '', stop: jest.fn(), start: jest.fn(), connect: jest.fn(), frequency: { setValueAtTime: jest.fn() } };
        notes.push(note);
        return note;
      }
      createGain() {
        return { connect: jest.fn(), gain: { setValueAtTime: jest.fn(), exponentialRampToValueAtTime: jest.fn() } };
      }
    }

    afterEach(() => {
      stopBgm();
      resetAudioContext();
      Reflect.deleteProperty(window, 'AudioContext');
    });

    it('ボスの曲に切り替えると、予約済みのステージの曲を止める', async () => {
      Object.defineProperty(window, 'AudioContext', { value: FakeAudioContext, configurable: true });
      await enableAudio();

      playStageGameBgm(1);
      const stageNotes = [...notes];
      expect(stageNotes.length).toBeGreaterThan(0);
      playBossBgm();

      expect(getCurrentBgmType()).toBe(BgmType.BOSS);
      // 引数なしの stop() は「今すぐ止める」
      stageNotes.forEach(note => expect(note.stop).toHaveBeenLastCalledWith());
      notes.slice(stageNotes.length).forEach(note => expect(note.stop).toHaveBeenCalledTimes(1));
    });
  });

  describe('getCurrentBgmType', () => {
    it('停止中はnullを返す', () => {
      stopBgm();
      expect(getCurrentBgmType()).toBeNull();
    });
  });

  describe('isBgmPlaying', () => {
    it('停止中はfalseを返す', () => {
      stopBgm();
      expect(isBgmPlaying()).toBe(false);
    });
  });

  describe('pauseBgm / resumeBgm', () => {
    it('一時停止と再開がエラーなく呼び出せる', () => {
      expect(() => pauseBgm()).not.toThrow();
      expect(() => resumeBgm()).not.toThrow();
    });
  });

  describe('updateBgmSettings', () => {
    it('設定を更新できる', () => {
      expect(() => updateBgmSettings({ bgmVolume: 0.5 })).not.toThrow();
      expect(() => updateBgmSettings({ isMuted: true })).not.toThrow();
    });
  });

  describe('ヘルパー関数', () => {
    it('playTitleBgm がエラーなく呼び出せる', () => {
      expect(() => playTitleBgm()).not.toThrow();
      stopBgm();
    });

    it('playGameBgm がエラーなく呼び出せる', () => {
      expect(() => playGameBgm()).not.toThrow();
      stopBgm();
    });

    it('playClearJingle がエラーなく呼び出せる', () => {
      expect(() => playClearJingle()).not.toThrow();
      stopBgm();
    });

    it('playGameOverJingle がエラーなく呼び出せる', () => {
      expect(() => playGameOverJingle()).not.toThrow();
      stopBgm();
    });
  });
});
