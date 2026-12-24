import { createSoundSystem } from './sound';

// Mock AudioContext
window.AudioContext = jest.fn().mockImplementation(() => ({
  createOscillator: () => ({
    connect: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
    frequency: { value: 0 },
    type: 'sine',
  }),
  createGain: () => ({
    connect: jest.fn(),
    gain: {
      value: 0,
      setValueAtTime: jest.fn(),
      exponentialRampToValueAtTime: jest.fn(),
    },
  }),
  currentTime: 0,
  destination: {},
}));

describe('サウンドシステム', () => {
  it('SoundSystem が bgmStart/bgmStop/bgmSetTempo メソッドを持つ', () => {
    const sound = createSoundSystem();
    expect(typeof sound.bgmStart).toBe('function');
    expect(typeof sound.bgmStop).toBe('function');
    expect(typeof sound.bgmSetTempo).toBe('function');
  });

  it('SoundSystem が countdown/go メソッドを持つ', () => {
    const sound = createSoundSystem();
    expect(typeof sound.countdown).toBe('function');
    expect(typeof sound.go).toBe('function');
  });

  it('hit() が速度パラメータを受け取れる', () => {
    const sound = createSoundSystem();
    // 速度パラメータ付きで呼び出してもエラーにならない
    expect(() => sound.hit(5)).not.toThrow();
    expect(() => sound.hit(10)).not.toThrow();
    expect(() => sound.hit()).not.toThrow();
  });

  it('wall() が角度パラメータを受け取れる', () => {
    const sound = createSoundSystem();
    expect(() => sound.wall(0.5)).not.toThrow();
    expect(() => sound.wall()).not.toThrow();
  });

  it('bgmStart/bgmStop が正しく動作する', () => {
    const sound = createSoundSystem();
    expect(() => sound.bgmStart()).not.toThrow();
    expect(() => sound.bgmStop()).not.toThrow();
  });

  it('bgmSetTempo が正しく動作する', () => {
    const sound = createSoundSystem();
    expect(() => sound.bgmSetTempo(1.3)).not.toThrow();
  });
});
