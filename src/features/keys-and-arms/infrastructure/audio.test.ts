/**
 * KEYS & ARMS — オーディオテスト
 */
import { createAudio, getAudioContextConstructor } from './audio';
import type { GameState } from '../domain/types/game-state';
import type { AudioModule } from '../application/ports/audio';
import { createMockAudioContext, type MockAudioContext } from '../__tests__/helpers/mock-factories';

/** window に AudioContext / webkitAudioContext を動的に設定するための型 */
interface WindowWithAudioContext {
  AudioContext: jest.Mock | undefined;
  webkitAudioContext: unknown;
  [key: string]: unknown;
}

describe('getAudioContextConstructor', () => {
  afterEach(() => {
    delete (window as unknown as WindowWithAudioContext).AudioContext;
    delete (window as unknown as WindowWithAudioContext).webkitAudioContext;
  });

  it('AudioContext が存在する場合はそれを返す', () => {
    // Arrange
    const MockCtor = jest.fn();
    (window as unknown as WindowWithAudioContext).AudioContext = MockCtor;

    // Act
    const Ctor = getAudioContextConstructor();

    // Assert
    expect(Ctor).toBe(MockCtor);
  });

  it('AudioContext がなく webkitAudioContext がある場合はフォールバックする', () => {
    // Arrange
    const MockWebKitCtor = jest.fn();
    (window as unknown as WindowWithAudioContext).AudioContext = undefined;
    (window as unknown as WindowWithAudioContext).webkitAudioContext = MockWebKitCtor;

    // Act
    const Ctor = getAudioContextConstructor();

    // Assert
    expect(Ctor).toBe(MockWebKitCtor);
  });

  it('どちらもない場合は undefined を返す', () => {
    // Arrange
    (window as unknown as WindowWithAudioContext).AudioContext = undefined;
    (window as unknown as WindowWithAudioContext).webkitAudioContext = undefined;

    // Act
    const Ctor = getAudioContextConstructor();

    // Assert
    expect(Ctor).toBeUndefined();
  });
});

describe('audio モジュール', () => {
  let G: GameState;
  let audio: AudioModule;
  let mockAC: MockAudioContext;

  beforeEach(() => {
    mockAC = createMockAudioContext();
    (window as unknown as WindowWithAudioContext).AudioContext = jest.fn().mockReturnValue(mockAC);
    (window as unknown as WindowWithAudioContext).webkitAudioContext = undefined;

    G = {
      state: 'cave',
      hitStop: 0,
      bgmBeat: 0,
      cav: { won: false },
      grs: { won: false },
      bos: { won: false },
    } as unknown as GameState;
    audio = createAudio(G);
  });

  afterEach(() => {
    delete (window as unknown as WindowWithAudioContext).AudioContext;
    delete (window as unknown as WindowWithAudioContext).webkitAudioContext;
  });

  describe('ea()', () => {
    it('AudioContextが生成される', () => {
      audio.ea();
      expect((window as unknown as WindowWithAudioContext).AudioContext).toHaveBeenCalled();
    });

    it('2回目の呼び出しで新規AudioContextを生成しない', () => {
      audio.ea();
      audio.ea();
      expect((window as unknown as WindowWithAudioContext).AudioContext).toHaveBeenCalledTimes(1);
    });
  });

  describe('tn()', () => {
    it('tn() 呼び出しで ea() が自動初期化される', () => {
      // Arrange（ea() を明示的に呼ばない）

      // Act
      audio.tn(440, 0.1);

      // Assert — 自動初期化により AudioContext が生成される
      expect((window as unknown as WindowWithAudioContext).AudioContext).toHaveBeenCalled();
      expect(mockAC.createOscillator).toHaveBeenCalled();
    });

    it('オシレータが生成・接続・開始・停止される', () => {
      // Arrange
      audio.ea();

      // Act
      audio.tn(440, 0.1);

      // Assert
      expect(mockAC.createOscillator).toHaveBeenCalled();
      expect(mockAC._oscillator.connect).toHaveBeenCalled();
      expect(mockAC._oscillator.start).toHaveBeenCalled();
      expect(mockAC._oscillator.stop).toHaveBeenCalled();
    });
  });

  describe('noise()', () => {
    it('バッファソースが生成される', () => {
      audio.ea();
      audio.noise(0.1);
      expect(mockAC.createBufferSource).toHaveBeenCalled();
      expect(mockAC._bufferSource.connect).toHaveBeenCalled();
      expect(mockAC._bufferSource.start).toHaveBeenCalled();
      expect(mockAC._bufferSource.stop).toHaveBeenCalled();
    });
  });

  describe('S.tick()', () => {
    it('tnを呼び出す', () => {
      audio.ea();
      audio.S.tick();
      expect(mockAC.createOscillator).toHaveBeenCalled();
    });
  });

  describe('S.hit()', () => {
    it('複数音が生成される（tn + noise）', () => {
      audio.ea();
      audio.S.hit();
      // hit() は tn を2回 + noise を1回呼ぶ
      expect(mockAC.createOscillator).toHaveBeenCalledTimes(2);
      expect(mockAC.createBufferSource).toHaveBeenCalledTimes(1);
    });
  });

  describe('bgmTick()', () => {
    it('caveステートでトーンが生成される', () => {
      audio.ea();
      G.state = 'cave';
      G.bgmBeat = 0;
      audio.bgmTick();
      // bgmBeat=1, 1%4!==0, 1%8!==0, 1%16!==0 なのでトーンなし
      // bgmBeat をリセットして4の倍数にする
      G.bgmBeat = 3;
      audio.bgmTick();
      // bgmBeat=4, 4%4===0 なのでトーンあり
      expect(mockAC.createOscillator).toHaveBeenCalled();
    });

    it('勝利シーケンス中は無音', () => {
      audio.ea();
      G.state = 'cave';
      G.cav.won = true;
      const callsBefore = mockAC.createOscillator.mock.calls.length;
      audio.bgmTick();
      expect(mockAC.createOscillator.mock.calls.length).toBe(callsBefore);
    });
  });
});
