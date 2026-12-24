/**
 * audio のテスト
 */

describe('BgmEngine', () => {
  let mockAudioContext: {
    createOscillator: jest.Mock;
    createGain: jest.Mock;
    destination: object;
    currentTime: number;
  };
  let mockOscillator: {
    connect: jest.Mock;
    start: jest.Mock;
    stop: jest.Mock;
    frequency: { setValueAtTime: jest.Mock };
    type: string;
  };
  let mockGainNode: {
    connect: jest.Mock;
    gain: { setValueAtTime: jest.Mock; linearRampToValueAtTime: jest.Mock };
  };

  beforeEach(() => {
    jest.resetModules();

    mockOscillator = {
      connect: jest.fn(),
      start: jest.fn(),
      stop: jest.fn(),
      frequency: { setValueAtTime: jest.fn() },
      type: 'sine',
    };
    mockGainNode = {
      connect: jest.fn(),
      gain: {
        setValueAtTime: jest.fn(),
        linearRampToValueAtTime: jest.fn(),
      },
    };
    mockAudioContext = {
      createOscillator: jest.fn(() => mockOscillator),
      createGain: jest.fn(() => mockGainNode),
      destination: {},
      currentTime: 0,
    };

    // AudioContext モック
    (globalThis as unknown as { AudioContext: unknown }).AudioContext = jest.fn(() => mockAudioContext);
  });

  afterEach(async () => {
    // BgmEngine の setInterval を確実に停止（Jest がハングしないようにする）
    try {
      const { BgmEngine } = await import('./audio');
      BgmEngine.stop();
    } catch { /* ignore */ }
    jest.restoreAllMocks();
    delete (globalThis as unknown as { AudioContext?: unknown }).AudioContext;
  });

  it('BgmEngine.play(type) でBGMが再生される', async () => {
    const { BgmEngine } = await import('./audio');
    BgmEngine.init();
    BgmEngine.play('grassland');

    // OscillatorNode が作成されていること
    expect(mockAudioContext.createOscillator).toHaveBeenCalled();
    expect(mockAudioContext.createGain).toHaveBeenCalled();
  });

  it('BgmEngine.stop() でBGMが停止する', async () => {
    const { BgmEngine } = await import('./audio');
    BgmEngine.init();
    BgmEngine.play('grassland');
    BgmEngine.stop();

    // 停止後は isPlaying が false
    expect(BgmEngine.isPlaying()).toBe(false);
  });

  it('BgmEngine.setVolume() で音量を変更できる', async () => {
    const { BgmEngine } = await import('./audio');
    BgmEngine.init();
    BgmEngine.setVolume(0.5);

    // 音量が 0〜1 の範囲内で設定される
    expect(BgmEngine.getVolume()).toBe(0.5);
  });

  it('BgmEngine.setVolume() は 0〜1 の範囲にクランプする', async () => {
    const { BgmEngine } = await import('./audio');
    BgmEngine.init();

    BgmEngine.setVolume(-0.5);
    expect(BgmEngine.getVolume()).toBe(0);

    BgmEngine.setVolume(1.5);
    expect(BgmEngine.getVolume()).toBe(1);
  });

  it('バイオーム切替時に play() を再度呼ぶと BGM が切り替わる', async () => {
    const { BgmEngine } = await import('./audio');
    BgmEngine.init();
    BgmEngine.play('grassland');
    BgmEngine.play('glacier');

    // 新しい BGM が再生中
    expect(BgmEngine.isPlaying()).toBe(true);
  });

  it('同じBGMタイプで play() を再度呼ぶとスキップされる', async () => {
    const { BgmEngine } = await import('./audio');
    BgmEngine.init();
    BgmEngine.play('grassland');
    const callCount = mockAudioContext.createOscillator.mock.calls.length;
    // 同じタイプで再度再生
    BgmEngine.play('grassland');
    // 新しい Oscillator が作成されていないこと
    expect(mockAudioContext.createOscillator.mock.calls.length).toBe(callCount);
  });

  it('getCurrentType() で再生中のBGMタイプを取得できる', async () => {
    const { BgmEngine } = await import('./audio');
    BgmEngine.init();

    expect(BgmEngine.getCurrentType()).toBeNull();
    BgmEngine.play('volcano');
    expect(BgmEngine.getCurrentType()).toBe('volcano');
    BgmEngine.stop();
    expect(BgmEngine.getCurrentType()).toBeNull();
  });
});

describe('AudioEngine', () => {
  let mockAudioContext2: {
    createOscillator: jest.Mock;
    createGain: jest.Mock;
    destination: object;
    currentTime: number;
  };
  let mockOsc2: {
    connect: jest.Mock;
    start: jest.Mock;
    stop: jest.Mock;
    frequency: { setValueAtTime: jest.Mock; exponentialRampToValueAtTime: jest.Mock };
    type: string;
  };
  let mockGain2: {
    connect: jest.Mock;
    gain: { setValueAtTime: jest.Mock; exponentialRampToValueAtTime: jest.Mock };
  };

  beforeEach(() => {
    jest.resetModules();
    mockOsc2 = {
      connect: jest.fn(),
      start: jest.fn(),
      stop: jest.fn(),
      frequency: { setValueAtTime: jest.fn(), exponentialRampToValueAtTime: jest.fn() },
      type: 'sine',
    };
    mockGain2 = {
      connect: jest.fn(),
      gain: { setValueAtTime: jest.fn(), exponentialRampToValueAtTime: jest.fn() },
    };
    mockAudioContext2 = {
      createOscillator: jest.fn(() => mockOsc2),
      createGain: jest.fn(() => mockGain2),
      destination: {},
      currentTime: 0,
    };
    (globalThis as unknown as { AudioContext: unknown }).AudioContext = jest.fn(() => mockAudioContext2);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    delete (globalThis as unknown as { AudioContext?: unknown }).AudioContext;
  });

  it('AudioEngine.play() で SFX が再生される', async () => {
    const { AudioEngine } = await import('./audio');
    AudioEngine.init();
    AudioEngine.play('hit');

    expect(mockAudioContext2.createOscillator).toHaveBeenCalled();
    expect(mockAudioContext2.createGain).toHaveBeenCalled();
    expect(mockOsc2.start).toHaveBeenCalled();
    expect(mockOsc2.stop).toHaveBeenCalled();
  });

  it('AudioEngine.setSfxVolume() で音量を設定・取得できる', async () => {
    const { AudioEngine } = await import('./audio');
    AudioEngine.init();
    AudioEngine.setSfxVolume(0.75);
    expect(AudioEngine.getSfxVolume()).toBe(0.75);
  });

  it('AudioEngine.setSfxVolume() は 0〜1 にクランプされる', async () => {
    const { AudioEngine } = await import('./audio');
    AudioEngine.init();

    AudioEngine.setSfxVolume(-1);
    expect(AudioEngine.getSfxVolume()).toBe(0);

    AudioEngine.setSfxVolume(2);
    expect(AudioEngine.getSfxVolume()).toBe(1);
  });
});

describe('AudioEngine.cleanup()', () => {
  let mockClose: jest.Mock;
  let mockResume: jest.Mock;
  let mockAudioContext: {
    createOscillator: jest.Mock;
    createGain: jest.Mock;
    destination: object;
    currentTime: number;
    state: string;
    close: jest.Mock;
    resume: jest.Mock;
  };
  let mockOscillator: {
    connect: jest.Mock;
    start: jest.Mock;
    stop: jest.Mock;
    disconnect: jest.Mock;
    frequency: { setValueAtTime: jest.Mock };
    type: string;
    onended: (() => void) | null;
  };
  let mockGainNode: {
    connect: jest.Mock;
    disconnect: jest.Mock;
    gain: { setValueAtTime: jest.Mock; linearRampToValueAtTime: jest.Mock };
  };

  beforeEach(() => {
    jest.resetModules();
    jest.useFakeTimers();

    mockClose = jest.fn().mockResolvedValue(undefined);
    mockResume = jest.fn().mockResolvedValue(undefined);

    mockOscillator = {
      connect: jest.fn(),
      start: jest.fn(),
      stop: jest.fn(),
      disconnect: jest.fn(),
      frequency: { setValueAtTime: jest.fn() },
      type: 'sine',
      onended: null,
    };
    mockGainNode = {
      connect: jest.fn(),
      disconnect: jest.fn(),
      gain: {
        setValueAtTime: jest.fn(),
        linearRampToValueAtTime: jest.fn(),
      },
    };
    mockAudioContext = {
      createOscillator: jest.fn(() => ({ ...mockOscillator })),
      createGain: jest.fn(() => ({ ...mockGainNode })),
      destination: {},
      currentTime: 0,
      state: 'running',
      close: mockClose,
      resume: mockResume,
    };

    (globalThis as unknown as { AudioContext: unknown }).AudioContext = jest.fn(
      () => mockAudioContext,
    );
  });

  afterEach(async () => {
    // テスト後の安全な後片付け
    try {
      const { BgmEngine } = await import('./audio');
      BgmEngine.stop();
    } catch {
      /* ignore */
    }
    jest.useRealTimers();
    jest.restoreAllMocks();
    delete (globalThis as unknown as { AudioContext?: unknown }).AudioContext;
  });

  it('cleanup() 呼び出し後に BGM が停止する', async () => {
    // Arrange: BGM を再生
    const { AudioEngine, BgmEngine } = await import('./audio');
    AudioEngine.init();
    BgmEngine.play('grassland');
    expect(BgmEngine.isPlaying()).toBe(true);

    // Act: cleanup を実行
    AudioEngine.cleanup();

    // Assert: BGM が停止している
    expect(BgmEngine.isPlaying()).toBe(false);
    expect(BgmEngine.getCurrentType()).toBeNull();
  });

  it('cleanup() 呼び出し後に setInterval がクリアされる', async () => {
    // Arrange: BGM を再生（setInterval が動いている状態）
    const { AudioEngine, BgmEngine } = await import('./audio');
    AudioEngine.init();
    BgmEngine.play('grassland');

    // Act: cleanup を実行
    AudioEngine.cleanup();

    // Assert: タイマーを進めても新しい音が再生されない
    const callCountBefore = mockAudioContext.createOscillator.mock.calls.length;
    jest.advanceTimersByTime(5000);
    const callCountAfter = mockAudioContext.createOscillator.mock.calls.length;
    expect(callCountAfter).toBe(callCountBefore);
  });

  it('cleanup() 呼び出し後に AudioContext.close() が呼ばれる', async () => {
    // Arrange: AudioContext を初期化
    const { AudioEngine } = await import('./audio');
    AudioEngine.init();

    // Act: cleanup を実行
    AudioEngine.cleanup();

    // Assert: close() が呼ばれている
    expect(mockClose).toHaveBeenCalledTimes(1);
  });

  it('cleanup() を複数回呼んでもエラーにならない', async () => {
    // Arrange: AudioContext を初期化
    const { AudioEngine } = await import('./audio');
    AudioEngine.init();

    // Act & Assert: 複数回 cleanup を呼んでも例外が発生しない
    expect(() => {
      AudioEngine.cleanup();
      AudioEngine.cleanup();
      AudioEngine.cleanup();
    }).not.toThrow();
  });

  it('cleanup() 後に init() で新しい AudioContext が生成される', async () => {
    // Arrange: 初期化して cleanup
    const { AudioEngine } = await import('./audio');
    const AudioContextMock = (globalThis as unknown as { AudioContext: jest.Mock }).AudioContext;
    AudioEngine.init();
    expect(AudioContextMock).toHaveBeenCalledTimes(1);

    AudioEngine.cleanup();

    // Act: 再度初期化
    AudioEngine.init();

    // Assert: 新しい AudioContext が生成されている（コンストラクタが2回目の呼び出し）
    expect(AudioContextMock).toHaveBeenCalledTimes(2);
  });

  it('cleanup() 後に再度 BGM を正常に再生できる', async () => {
    // Arrange: BGM を再生して cleanup
    const { AudioEngine, BgmEngine } = await import('./audio');
    AudioEngine.init();
    BgmEngine.play('grassland');
    AudioEngine.cleanup();
    expect(BgmEngine.isPlaying()).toBe(false);

    // Act: 再度初期化して BGM 再生
    AudioEngine.init();
    BgmEngine.play('volcano');

    // Assert: BGM が正常に再生されている
    expect(BgmEngine.isPlaying()).toBe(true);
    expect(BgmEngine.getCurrentType()).toBe('volcano');
  });
});
