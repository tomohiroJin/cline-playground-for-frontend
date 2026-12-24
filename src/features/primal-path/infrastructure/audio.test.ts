/**
 * audio のテスト
 */

describe('bgmEngine', () => {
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
    // bgmEngine の setInterval を確実に停止（Jest がハングしないようにする）
    try {
      const { bgmEngine } = await import('./audio');
      bgmEngine.stop();
    } catch { /* ignore */ }
    jest.restoreAllMocks();
    delete (globalThis as unknown as { AudioContext?: unknown }).AudioContext;
  });

  it('bgmEngine.play(type) でBGMが再生される', async () => {
    const { bgmEngine } = await import('./audio');
    bgmEngine.init();
    bgmEngine.play('grassland');

    // OscillatorNode が作成されていること
    expect(mockAudioContext.createOscillator).toHaveBeenCalled();
    expect(mockAudioContext.createGain).toHaveBeenCalled();
  });

  it('bgmEngine.stop() でBGMが停止する', async () => {
    const { bgmEngine } = await import('./audio');
    bgmEngine.init();
    bgmEngine.play('grassland');
    bgmEngine.stop();

    // 停止後は isPlaying が false
    expect(bgmEngine.isPlaying()).toBe(false);
  });

  it('bgmEngine.setVolume() で音量を変更できる', async () => {
    const { bgmEngine } = await import('./audio');
    bgmEngine.init();
    bgmEngine.setVolume(0.5);

    // 音量が 0〜1 の範囲内で設定される
    expect(bgmEngine.getVolume()).toBe(0.5);
  });

  it('bgmEngine.setVolume() は 0〜1 の範囲にクランプする', async () => {
    const { bgmEngine } = await import('./audio');
    bgmEngine.init();

    bgmEngine.setVolume(-0.5);
    expect(bgmEngine.getVolume()).toBe(0);

    bgmEngine.setVolume(1.5);
    expect(bgmEngine.getVolume()).toBe(1);
  });

  it('バイオーム切替時に play() を再度呼ぶと BGM が切り替わる', async () => {
    const { bgmEngine } = await import('./audio');
    bgmEngine.init();
    bgmEngine.play('grassland');
    bgmEngine.play('glacier');

    // 新しい BGM が再生中
    expect(bgmEngine.isPlaying()).toBe(true);
  });

  it('同じBGMタイプで play() を再度呼ぶとスキップされる', async () => {
    const { bgmEngine } = await import('./audio');
    bgmEngine.init();
    bgmEngine.play('grassland');
    const callCount = mockAudioContext.createOscillator.mock.calls.length;
    // 同じタイプで再度再生
    bgmEngine.play('grassland');
    // 新しい Oscillator が作成されていないこと
    expect(mockAudioContext.createOscillator.mock.calls.length).toBe(callCount);
  });

  it('getCurrentType() で再生中のBGMタイプを取得できる', async () => {
    const { bgmEngine } = await import('./audio');
    bgmEngine.init();

    expect(bgmEngine.getCurrentType()).toBeNull();
    bgmEngine.play('volcano');
    expect(bgmEngine.getCurrentType()).toBe('volcano');
    bgmEngine.stop();
    expect(bgmEngine.getCurrentType()).toBeNull();
  });
});

describe('audioEngine', () => {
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

  it('audioEngine.play() で SFX が再生される', async () => {
    const { audioEngine } = await import('./audio');
    audioEngine.init();
    audioEngine.play('hit');

    expect(mockAudioContext2.createOscillator).toHaveBeenCalled();
    expect(mockAudioContext2.createGain).toHaveBeenCalled();
    expect(mockOsc2.start).toHaveBeenCalled();
    expect(mockOsc2.stop).toHaveBeenCalled();
  });

  it('audioEngine.setSfxVolume() で音量を設定・取得できる', async () => {
    const { audioEngine } = await import('./audio');
    audioEngine.init();
    audioEngine.setSfxVolume(0.75);
    expect(audioEngine.getSfxVolume()).toBe(0.75);
  });

  it('audioEngine.setSfxVolume() は 0〜1 にクランプされる', async () => {
    const { audioEngine } = await import('./audio');
    audioEngine.init();

    audioEngine.setSfxVolume(-1);
    expect(audioEngine.getSfxVolume()).toBe(0);

    audioEngine.setSfxVolume(2);
    expect(audioEngine.getSfxVolume()).toBe(1);
  });
});

describe('audioEngine.cleanup()', () => {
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
      const { bgmEngine } = await import('./audio');
      bgmEngine.stop();
    } catch {
      /* ignore */
    }
    jest.useRealTimers();
    jest.restoreAllMocks();
    delete (globalThis as unknown as { AudioContext?: unknown }).AudioContext;
  });

  it('cleanup() 呼び出し後に BGM が停止する', async () => {
    // Arrange: BGM を再生
    const { audioEngine, bgmEngine } = await import('./audio');
    audioEngine.init();
    bgmEngine.play('grassland');
    expect(bgmEngine.isPlaying()).toBe(true);

    // Act: cleanup を実行
    audioEngine.cleanup();

    // Assert: BGM が停止している
    expect(bgmEngine.isPlaying()).toBe(false);
    expect(bgmEngine.getCurrentType()).toBeNull();
  });

  it('cleanup() 呼び出し後に setInterval がクリアされる', async () => {
    // Arrange: BGM を再生（setInterval が動いている状態）
    const { audioEngine, bgmEngine } = await import('./audio');
    audioEngine.init();
    bgmEngine.play('grassland');

    // Act: cleanup を実行
    audioEngine.cleanup();

    // Assert: タイマーを進めても新しい音が再生されない
    const callCountBefore = mockAudioContext.createOscillator.mock.calls.length;
    jest.advanceTimersByTime(5000);
    const callCountAfter = mockAudioContext.createOscillator.mock.calls.length;
    expect(callCountAfter).toBe(callCountBefore);
  });

  it('cleanup() 呼び出し後に AudioContext.close() が呼ばれる', async () => {
    // Arrange: AudioContext を初期化
    const { audioEngine } = await import('./audio');
    audioEngine.init();

    // Act: cleanup を実行
    audioEngine.cleanup();

    // Assert: close() が呼ばれている
    expect(mockClose).toHaveBeenCalledTimes(1);
  });

  it('cleanup() を複数回呼んでもエラーにならない', async () => {
    // Arrange: AudioContext を初期化
    const { audioEngine } = await import('./audio');
    audioEngine.init();

    // Act & Assert: 複数回 cleanup を呼んでも例外が発生しない
    expect(() => {
      audioEngine.cleanup();
      audioEngine.cleanup();
      audioEngine.cleanup();
    }).not.toThrow();
  });

  it('cleanup() 後に init() で新しい AudioContext が生成される', async () => {
    // Arrange: 初期化して cleanup
    const { audioEngine } = await import('./audio');
    const audioContextMock = (globalThis as unknown as { AudioContext: jest.Mock }).AudioContext;
    audioEngine.init();
    expect(audioContextMock).toHaveBeenCalledTimes(1);

    audioEngine.cleanup();

    // Act: 再度初期化
    audioEngine.init();

    // Assert: 新しい AudioContext が生成されている（コンストラクタが2回目の呼び出し）
    expect(audioContextMock).toHaveBeenCalledTimes(2);
  });

  it('cleanup() 後に再度 BGM を正常に再生できる', async () => {
    // Arrange: BGM を再生して cleanup
    const { audioEngine, bgmEngine } = await import('./audio');
    audioEngine.init();
    bgmEngine.play('grassland');
    audioEngine.cleanup();
    expect(bgmEngine.isPlaying()).toBe(false);

    // Act: 再度初期化して BGM 再生
    audioEngine.init();
    bgmEngine.play('volcano');

    // Assert: BGM が正常に再生されている
    expect(bgmEngine.isPlaying()).toBe(true);
    expect(bgmEngine.getCurrentType()).toBe('volcano');
  });
});
