/**
 * 迷宮の残響 - 画面全体のテスト（音声設定）
 */
jest.mock('../infrastructure/audio/audio-engine', () => ({
  ...jest.requireActual('../infrastructure/audio/audio-engine'),
  audioEngine: {
    init: jest.fn(),
    resume: jest.fn(),
    setSfxVolume: jest.fn(),
    sfx: new Proxy({}, { get: () => () => undefined }),
    bgm: {
      startFloorBgm: jest.fn(), stopBgm: jest.fn(), setEventMood: jest.fn(),
      updateCrisis: jest.fn(), setBgmVolume: jest.fn(),
    },
  },
}));

import { fireEvent, render, screen } from '@testing-library/react';
import { LabyrinthEchoGame } from './LabyrinthEchoGame';
import { audioEngine, DEFAULT_AUDIO_SETTINGS, loadAudioSettings, saveAudioSettings } from '../infrastructure/audio/audio-engine';

describe('LabyrinthEchoGame の音声設定', () => {
  let scrollTo: jest.SpyInstance;
  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
    // jsdom は window.scrollTo を実装していない
    scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });
  afterEach(() => scrollTo.mockRestore());

  /** 「探索を開始する」から難易度を選んで、最初の層に入る */
  const startRun = async () => {
    render(<LabyrinthEchoGame />);
    fireEvent.click(await screen.findByRole('button', { name: '探索を開始する' }));
    fireEvent.click(screen.getByRole('button', { name: /探索者/ }));
  };

  it.each([
    ['両方 OFF', { sfxEnabled: false, bgmEnabled: false }],
    ['BGM だけ OFF', { sfxEnabled: true, bgmEnabled: false }],
    ['効果音だけ OFF', { sfxEnabled: false, bgmEnabled: true }],
  ])('%sの設定は、探索を始めても変わらない', async (_, off) => {
    const settings = { ...DEFAULT_AUDIO_SETTINGS, ...off };
    saveAudioSettings(settings);
    await startRun();
    expect(loadAudioSettings()).toEqual(settings);
    expect((audioEngine.bgm.startFloorBgm as jest.Mock).mock.calls.length > 0).toBe(off.bgmEnabled);
  });

  it.each([
    ['ON なら設定の音量', true, 0.3],
    ['OFF なら 0', false, 0],
  ])('効果音の音量は、%sで鳴らす', async (_, sfxEnabled, expected) => {
    saveAudioSettings({ ...DEFAULT_AUDIO_SETTINGS, sfxEnabled, sfxVolume: 0.3 });
    await startRun();
    expect(audioEngine.setSfxVolume).toHaveBeenLastCalledWith(expected);
  });

  it('設定画面で効果音の音量を動かすと、すぐに音へ反映する', async () => {
    render(<LabyrinthEchoGame />);
    fireEvent.click(await screen.findByRole('button', { name: /設定/ }));
    fireEvent.change(screen.getByLabelText('効果音音量'), { target: { value: '0.9' } });
    expect(audioEngine.setSfxVolume).toHaveBeenLastCalledWith(0.9);
    expect(loadAudioSettings().sfxVolume).toBe(0.9);
  });

  it('音が ON なら、探索を始めた時に、止まっていた音を再開する', async () => {
    await startRun();
    expect(audioEngine.init).toHaveBeenCalled();
    expect(audioEngine.resume).toHaveBeenCalled();
    expect(audioEngine.bgm.startFloorBgm).toHaveBeenCalledWith(1);
  });
});
