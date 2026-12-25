import { AudioSettings, DEFAULT_AUDIO_SETTINGS } from '../../domain/audio-settings';
import { loadAudioSettings, saveAudioSettings } from './audio-settings-storage';

// localStorage モック
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string): string | null => store[key] ?? null),
    setItem: jest.fn((key: string, value: string) => { store[key] = value; }),
    removeItem: jest.fn((key: string) => { delete store[key]; }),
    clear: jest.fn(() => { store = {}; }),
  };
})();

Object.defineProperty(window, 'localStorage', { value: localStorageMock });

beforeEach(() => {
  localStorageMock.clear();
  jest.clearAllMocks();
});

describe('AudioSettings 型', () => {
  it('デフォルト設定が定義されている', () => {
    expect(DEFAULT_AUDIO_SETTINGS.bgmVolume).toBe(50);
    expect(DEFAULT_AUDIO_SETTINGS.seVolume).toBe(50);
    expect(DEFAULT_AUDIO_SETTINGS.muted).toBe(false);
  });
});

describe('音量設定の保存・読み込み', () => {
  it('音量設定を localStorage に保存できる', () => {
    const settings: AudioSettings = { bgmVolume: 80, seVolume: 60, muted: false };
    saveAudioSettings(settings);
    expect(localStorageMock.setItem).toHaveBeenCalledWith(
      'air_hockey_audio_settings',
      JSON.stringify(settings)
    );
  });

  it('音量設定を localStorage から読み込める', () => {
    const settings: AudioSettings = { bgmVolume: 80, seVolume: 60, muted: false };
    localStorageMock.getItem.mockReturnValueOnce(JSON.stringify(settings));
    const result = loadAudioSettings();
    expect(result).toEqual(settings);
  });

  it('localStorage が空の場合はデフォルト設定を返す', () => {
    localStorageMock.getItem.mockReturnValueOnce(null as unknown as string);
    const result = loadAudioSettings();
    expect(result).toEqual(DEFAULT_AUDIO_SETTINGS);
  });

  it('不正なデータの場合はデフォルト設定を返す', () => {
    localStorageMock.getItem.mockReturnValueOnce('invalid json');
    const result = loadAudioSettings();
    expect(result).toEqual(DEFAULT_AUDIO_SETTINGS);
  });
});

it.each(['null', '{}', '{"bgmVolume":"50","seVolume":50,"muted":false}'])('形の違うデータ（%s）ならデフォルト設定を返す', (raw) => {
  localStorageMock.getItem.mockReturnValueOnce(raw);
  expect(loadAudioSettings()).toEqual(DEFAULT_AUDIO_SETTINGS);
});
