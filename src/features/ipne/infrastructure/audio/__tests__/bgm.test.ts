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

  describe('音が出せる時の再生', () => {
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

    beforeEach(() => { notes.length = 0; });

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

    /** 音を出せる状態にする */
    const enable = async () => {
      Object.defineProperty(window, 'AudioContext', { value: FakeAudioContext, configurable: true });
      await enableAudio();
    };

    it('消音にすると、予約済みの曲の残りも止め、解除すると同じ曲を始める', async () => {
      await enable();
      playTitleBgm();
      const titleNotes = [...notes];

      updateBgmSettings({ isMuted: true });
      expect(isBgmPlaying()).toBe(false);
      titleNotes.forEach(note => expect(note.stop).toHaveBeenLastCalledWith());

      updateBgmSettings({ isMuted: false });
      expect(getCurrentBgmType()).toBe(BgmType.TITLE);
      expect(notes).toHaveLength(titleNotes.length * 2);
    });

    it.each([
      ['消音', { isMuted: true }, { isMuted: false }],
      // 音量を変えた時も、画面側は消音の設定を一緒に渡す
      ['音量0', { bgmVolume: 0, isMuted: false }, { bgmVolume: 0.5, isMuted: false }],
    ])('%sのまま始めた曲は、音を出せるようになった時に始まる', async (_, silent, audible) => {
      await enable();
      updateBgmSettings(silent);
      playTitleBgm();
      expect(notes).toHaveLength(0);
      expect(getCurrentBgmType()).toBeNull();

      updateBgmSettings(audible);
      expect(getCurrentBgmType()).toBe(BgmType.TITLE);
      expect(notes.length).toBeGreaterThan(0);
    });

    it('消音のまま止めた曲と、1回だけの曲は、解除しても鳴らさない', async () => {
      await enable();
      updateBgmSettings({ isMuted: true });
      playTitleBgm();
      stopBgm();
      updateBgmSettings({ isMuted: false });
      expect(notes).toHaveLength(0);

      updateBgmSettings({ isMuted: true });
      playClearJingle();
      updateBgmSettings({ isMuted: false });
      expect(notes).toHaveLength(0);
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
