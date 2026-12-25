import { audioEngine, DEFAULT_AUDIO_SETTINGS, loadAudioSettings, saveAudioSettings } from './audio-engine';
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

describe('音の出口', () => {
  /** 出力に直接つながった音量ノード（音の出口）を記録する */
  const outputs: { gain: { value: number } }[] = [];
  const destination = {};
  /** 効果音の出口（最初の効果音で1つだけ作られ、使い回される） */
  let sfxOutput: { gain: { value: number } };
  /** value は、予約された変化がすべて終わった後の値 */
  const param = () => {
    let base = 1;
    let events: { value: number; time: number }[] = [];
    const add = (value: number, time: number) => {
      events = [...events, { value, time }].sort((a, b) => a.time - b.time);
    };
    return {
      get value() { return events.at(-1)?.value ?? base; },
      set value(next: number) { base = next; },
      setValueAtTime: add, linearRampToValueAtTime: add, exponentialRampToValueAtTime: add,
      cancelScheduledValues: (from: number) => { events = events.filter(event => event.time < from); },
    };
  };
  const node = () => {
    const self = {
      gain: param(), frequency: param(), detune: param(), start: jest.fn(), stop: jest.fn(), disconnect: jest.fn(),
      connect: (to: unknown) => { if (to === destination) outputs.push(self); },
    };
    return self;
  };

  beforeAll(() => {
    class FakeAudioContext {
      state = 'running';
      currentTime = 0;
      destination = destination;
      createOscillator = node;
      createGain = node;
      createBiquadFilter = node;
    }
    Object.defineProperty(window, 'AudioContext', { value: FakeAudioContext, configurable: true });
    audioEngine.sfx.tick();
    [sfxOutput] = outputs;
  });
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.runOnlyPendingTimers(); jest.useRealTimers(); });
  afterAll(() => { Reflect.deleteProperty(window, 'AudioContext'); });

  it('すぐに ON に戻しても、止めた BGM の音量は戻らない', () => {
    outputs.length = 0;
    audioEngine.bgm.setBgmVolume(0.5);
    audioEngine.bgm.startFloorBgm(1);
    audioEngine.bgm.stopBgm();
    audioEngine.bgm.setBgmVolume(0.5);
    audioEngine.bgm.startFloorBgm(1);
    expect(outputs.map(output => output.gain.value)).toEqual([0, 0.5]);
    audioEngine.bgm.stopBgm();
  });

  it('始まってすぐに短く止めても、始まりの音量の予約が残らない', () => {
    outputs.length = 0;
    audioEngine.bgm.startFloorBgm(1);
    audioEngine.bgm.stopBgm(100);
    expect(outputs.map(output => output.gain.value)).toEqual([0]);
  });

  it('効果音を OFF にすると、鳴っている音も、後から鳴る予約の音も聞こえない', () => {
    outputs.length = 0;
    audioEngine.sfx.ambient(1);
    audioEngine.sfx.levelUp();
    audioEngine.setSfxVolume(0);
    jest.advanceTimersByTime(1000);
    // 出口を通らない音が無いこと
    expect(outputs).toEqual([]);
    expect(sfxOutput.gain.value).toBe(0);
    audioEngine.setSfxVolume(DEFAULT_AUDIO_SETTINGS.sfxVolume);
    expect(sfxOutput.gain.value).toBe(1);
  });

  it('効果音の音量は、初期値で元の大きさのまま、上げるほど大きくなる', () => {
    const { sfxVolume: base } = DEFAULT_AUDIO_SETTINGS;
    const gainAt = (volume: number) => {
      audioEngine.setSfxVolume(volume);
      return sfxOutput.gain.value;
    };
    expect(gainAt(base)).toBe(1);
    expect(gainAt(base / 2)).toBeCloseTo(0.5);
    expect(gainAt(1)).toBeGreaterThan(1);
    audioEngine.setSfxVolume(base);
  });
});
