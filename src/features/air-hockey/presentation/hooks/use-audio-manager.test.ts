import { renderHook } from '@testing-library/react';
import { useAudioManager } from './use-audio-manager';
import { createSoundSystem } from '../../infrastructure/audio/sound';

jest.mock('../../infrastructure/audio/sound', () => ({
  createSoundSystem: jest.fn(() => ({
    bgmStop: jest.fn(), setBgmVolume: jest.fn(), setSeVolume: jest.fn(), setMuted: jest.fn(),
  })),
}));

describe('useAudioManager', () => {
  beforeEach(() => jest.clearAllMocks());

  it('ゲームから離れると BGM を止め、入り直すと新しく鳴らせる', () => {
    const first = renderHook(() => useAudioManager());
    const sound = first.result.current.getSound();
    expect(sound.bgmStop).not.toHaveBeenCalled();
    first.unmount();
    expect(sound.bgmStop).toHaveBeenCalledTimes(1);

    const second = renderHook(() => useAudioManager());
    expect(second.result.current.getSound()).not.toBe(sound);
  });

  it('音を一度も鳴らさずに離れても、音の仕組みを作らない', () => {
    renderHook(() => useAudioManager()).unmount();
    expect(createSoundSystem).not.toHaveBeenCalled();
  });
});
