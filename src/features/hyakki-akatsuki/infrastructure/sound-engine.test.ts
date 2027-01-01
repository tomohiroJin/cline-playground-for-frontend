import type { HourId } from '../domain/rules';
import { installFakeAudio } from '../audio-test-helpers';
import type { FakeAudio } from '../audio-test-helpers';
import { FADE_OUT_SECONDS } from './night-synth';
import { MAX_VOICES, MIN_GAP_SECONDS, createSoundEngine } from './sound-engine';
import type { SoundEngine } from './sound-engine';

const HOURS: ReadonlyArray<HourId> = ['boar', 'rat', 'ox', 'tiger'];

describe('createSoundEngine（夜の音の出口）', () => {
  const held: { audio?: FakeAudio } = {};
  const audio = (): FakeAudio => {
    if (!held.audio) throw new Error('準備ができていない');
    return held.audio;
  };
  beforeEach(() => {
    held.audio = installFakeAudio();
  });
  afterEach(() => audio().restore());

  const openEngine = (): SoundEngine => {
    const engine = createSoundEngine();
    engine.setOn(true);
    engine.unlock();
    return engine;
  };

  it('押されるまでは、音の準備をせず、何も鳴らさない', () => {
    const engine = createSoundEngine();
    engine.setOn(true);
    engine.setAmbience('boar', 0);
    engine.play('step');
    expect(audio().openedCount()).toBe(0);

    engine.unlock();
    engine.unlock();

    expect(audio().openedCount()).toBe(1);
    // 先に頼まれていた環境の音は、ここから鳴る。足音は、あとから遅れて鳴らさない
    expect(audio().endlessCount()).toBeGreaterThan(0);
    expect(audio().soundingCount()).toBe(audio().endlessCount());
  });

  it('切ってあれば、押されても準備をしない。入れて押せば鳴り、切ればすべて止まる', () => {
    const engine = createSoundEngine();
    engine.setAmbience('ox', 1);
    engine.unlock();
    expect(audio().openedCount()).toBe(0);

    engine.setOn(true);
    engine.unlock();
    engine.play('hour');
    expect(audio().soundingCount()).toBeGreaterThan(0);

    engine.setOn(false);
    expect(audio().states()).toEqual([]);
    expect(audio().soundingCount()).toBe(0);
  });

  it('環境の音は、刻を何度替えても1つぶんしか残らず、止めれば1つも残らない', () => {
    const engine = openEngine();
    const alone = HOURS.map((hour) => {
      engine.setAmbience(undefined, 0);
      engine.setAmbience(hour, 0);
      return audio().endlessCount();
    });

    HOURS.forEach((hour, index) => {
      engine.setAmbience(hour, 2);
      engine.setAmbience(hour, 0);
      expect(audio().endlessCount()).toBe(alone[index]);
      audio().advance(FADE_OUT_SECONDS);
      expect(audio().soundingCount()).toBe(alone[index]);
    });
    engine.setAmbience(undefined, 0);
    expect(audio().endlessCount()).toBe(0);
    audio().advance(FADE_OUT_SECONDS);
    expect(audio().soundingCount()).toBe(0);
  });

  it('続けて打っても、同じ音は間をおいて鳴り、手ごとの音は数の上限を超えない', () => {
    const engine = openEngine();
    engine.play('step');
    const perStep = audio().startedCount();
    Array.from({ length: 20 }).forEach(() => engine.play('step'));
    expect(audio().startedCount()).toBe(perStep);

    audio().advance(MIN_GAP_SECONDS);
    engine.play('step');
    expect(audio().startedCount()).toBe(perStep * 2);

    // 長い音で埋まっているあいだは、足音を省く
    audio().advance(1);
    Array.from({ length: MAX_VOICES }).forEach(() => {
      engine.play('hour');
      audio().advance(MIN_GAP_SECONDS);
    });
    const beforeStep = audio().startedCount();
    engine.play('step');
    expect(audio().startedCount()).toBe(beforeStep);
  });

  it('数がいっぱいでも、見つかった音のような大事な音は、古い音と入れ替えて鳴らす', () => {
    const engine = openEngine();
    Array.from({ length: MAX_VOICES }).forEach(() => {
      engine.play('hour');
      audio().advance(MIN_GAP_SECONDS);
    });
    const before = audio().startedCount();

    engine.play('caught');

    expect(audio().startedCount()).toBeGreaterThan(before);
  });

  it('別のタブへ移ると止まり、そのあいだの音は鳴らさず、戻ると続きから鳴る', () => {
    const engine = openEngine();
    engine.setAmbience('tiger', 0);
    const before = audio().startedCount();

    engine.pause();
    engine.play('caught');
    expect(audio().states()).toEqual(['suspended']);
    expect(audio().startedCount()).toBe(before);

    engine.resume();
    expect(audio().states()).toEqual(['running']);
    expect(audio().openedCount()).toBe(1);
  });

  it('片付けるとすべて閉じ、もう一度押せば使える', () => {
    const engine = openEngine();
    engine.setAmbience('boar', 0);
    const alone = audio().endlessCount();

    engine.dispose();
    engine.resume();
    expect(audio().states()).toEqual([]);

    engine.unlock();
    expect(audio().states()).toEqual(['running']);
    expect(audio().endlessCount()).toBe(alone);
  });

  it.each([
    ['AudioContext が無い', (): void => void Reflect.deleteProperty(window, 'AudioContext')],
    ['AudioContext を作れない', (): void => void installFakeAudio({ canStart: false })],
  ])('%s 環境でも、例外を投げない', (_name, breakAudio) => {
    breakAudio();
    const engine = createSoundEngine();

    expect(() => {
      engine.setOn(true);
      engine.unlock();
      engine.setAmbience('boar', 2);
      engine.play('caught');
      engine.pause();
      engine.resume();
      engine.setOn(false);
      engine.dispose();
    }).not.toThrow();
  });
});
