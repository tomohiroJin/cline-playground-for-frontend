import { DEFAULT_AUDIO_SETTINGS, loadAudioSettings, saveAudioSettings } from './audio-engine';
import type { AudioSettings } from './audio-engine';
import { AUDIO_SETTINGS_KEY } from '../storage/local-storage-adapter';

describe('音声設定の保存と読み込み', () => {
  beforeEach(() => { localStorage.clear(); });
  afterEach(() => { jest.restoreAllMocks(); });

  it('保存した設定を同じ値で読み込める', () => {
    const settings: AudioSettings = { bgmVolume: 0.8, sfxVolume: 0.6, bgmEnabled: false, sfxEnabled: true };
    saveAudioSettings(settings);
    expect(localStorage.getItem(AUDIO_SETTINGS_KEY)).toBe(JSON.stringify(settings));
    expect(loadAudioSettings()).toEqual(settings);
  });

  it('保存されていなければ既定値を返す', () => {
    expect(loadAudioSettings()).toEqual({ bgmVolume: 0.5, sfxVolume: 0.7, bgmEnabled: true, sfxEnabled: true });
  });

  it('保存データに無い項目は既定値で埋める', () => {
    localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify({ bgmVolume: 0.1 }));
    expect(loadAudioSettings()).toEqual({ ...DEFAULT_AUDIO_SETTINGS, bgmVolume: 0.1 });
  });

  it('壊れた JSON なら既定値を返す', () => {
    localStorage.setItem(AUDIO_SETTINGS_KEY, 'not valid json');
    expect(loadAudioSettings()).toEqual(DEFAULT_AUDIO_SETTINGS);
  });

  it.each([
    ['音量が文字列', { bgmVolume: '0.8' }],
    ['音量が null', { sfxVolume: null }],
    ['音量が 0〜1 の範囲外', { bgmVolume: 5 }],
    ['ON/OFF が真偽値でない', { sfxEnabled: 'false' }],
  ])('%s の項目があれば、全体を既定値に戻す', (_name, broken) => {
    const saved = { sfxEnabled: false, bgmEnabled: false, bgmVolume: 0.1, sfxVolume: 0.1, ...broken };
    localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(saved));
    expect(loadAudioSettings()).toEqual(DEFAULT_AUDIO_SETTINGS);
  });

  it.each(['[0.1]', '"abc"', '3', 'null'])('保存データが設定の形でなければ既定値を返す: %s', raw => {
    localStorage.setItem(AUDIO_SETTINGS_KEY, raw);
    expect(loadAudioSettings()).toEqual(DEFAULT_AUDIO_SETTINGS);
  });

  it('localStorage が使えなくても例外を投げない', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
    expect(loadAudioSettings()).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(() => saveAudioSettings(DEFAULT_AUDIO_SETTINGS)).not.toThrow();
  });
});
