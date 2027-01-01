import { createSoundPlayer } from './sound-player';
import type { SoundPlayer } from './sound-player';

type FakeSource = { readonly start: jest.Mock; readonly stop: jest.Mock };

/** 鳴らした音源と、時計と、止めたかどうかを見るための、音の入れ物の代わり */
class FakeContext {
  static created: FakeContext[] = [];
  /** resume が約束を返したまま進まない環境 */
  static blocked = false;
  state = 'suspended';
  currentTime = 0;
  sampleRate = 100;
  destination = {};
  sources: FakeSource[] = [];
  gains: { value: number }[] = [];

  constructor() {
    FakeContext.created.push(this);
  }

  private param = () => ({
    value: 1,
    setValueAtTime: jest.fn(),
    exponentialRampToValueAtTime: jest.fn(),
    linearRampToValueAtTime: jest.fn(),
    cancelScheduledValues: jest.fn(),
  });

  private node = () => {
    const node = { gain: this.param(), frequency: this.param(), Q: this.param(), connect: jest.fn((next: unknown) => next), disconnect: jest.fn() };
    return node;
  };

  private source = () => {
    const source = { ...this.node(), start: jest.fn(), stop: jest.fn(), buffer: null, loop: false, type: '' };
    this.sources.push(source);
    return source;
  };

  createGain = this.node;
  createBiquadFilter = this.node;
  createOscillator = this.source;
  createBufferSource = this.source;
  createBuffer = (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
  resume = jest.fn(() => {
    if (FakeContext.blocked) return new Promise<void>(() => undefined);
    this.state = 'running';
    return Promise.resolve();
  });
  suspend = jest.fn(() => {
    this.state = 'suspended';
    return Promise.resolve();
  });
  close = jest.fn(() => {
    this.state = 'closed';
    return Promise.resolve();
  });
}

const settle = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

const original = window.AudioContext;
const installContext = (value: unknown) => Object.defineProperty(window, 'AudioContext', { value, configurable: true, writable: true });

beforeEach(() => {
  FakeContext.created = [];
  FakeContext.blocked = false;
  installContext(FakeContext);
});
afterAll(() => installContext(original));

const current = (): FakeContext => {
  const ctx = FakeContext.created.at(-1);
  if (ctx === undefined) throw new Error('音の入れ物が無い');
  return ctx;
};

/** 最初の操作を済ませ、鳴らせる状態にする */
const startPlayer = async (): Promise<SoundPlayer> => {
  const player = createSoundPlayer(true);
  player.unlock();
  await settle();
  return player;
};

/** この操作で新しく鳴った音源の数 */
const countStarted = (act: () => void): number => {
  const before = current().sources.length;
  act();
  return current().sources.length - before;
};

describe('createSoundPlayer', () => {
  it('最初の操作（unlock）までは、音の入れ物を作らず、鳴らそうとしても何も起きない', () => {
    createSoundPlayer(true).play(['brush']);

    expect(FakeContext.created).toHaveLength(0);
  });

  it('切のあいだは、操作しても音の入れ物を作らない', () => {
    const player = createSoundPlayer(false);
    player.unlock();
    player.play(['brush']);

    expect(FakeContext.created).toHaveLength(0);
  });

  it('最初の操作と同時に頼んだ音も、鳴らせるようになってから鳴る', async () => {
    const player = createSoundPlayer(true);
    player.unlock();
    player.play(['brush']);
    await settle();

    expect(current().sources).toHaveLength(1);
  });

  it('続けて塗っても、0.11秒に1回までしか鳴らさない', async () => {
    const player = await startPlayer();

    // 15マスを 0.3秒でなぞる
    const started = countStarted(() => {
      for (let step = 0; step < 15; step += 1) {
        current().currentTime = step * 0.02;
        player.play(['brush']);
      }
    });

    expect(started).toBe(3);
  });

  it('同時に鳴る数に上限がある。小さな音は足さず、大事な音は古い音を止めて鳴らす', async () => {
    const player = await startPlayer();
    player.play(['ink', 'riddle', 'hit', 'scroll']);

    expect(countStarted(() => player.play(['brush']))).toBe(0);
    const [oldest] = current().sources;
    oldest?.stop.mockClear();
    expect(countStarted(() => player.play(['finish']))).toBeGreaterThan(0);
    expect(oldest?.stop).toHaveBeenCalled();
  });

  it('鳴り終わった音は、数に入れない', async () => {
    const player = await startPlayer();
    player.play(['ink', 'riddle', 'hit', 'scroll']);
    current().currentTime = 5;

    expect(countStarted(() => player.play(['brush']))).toBe(1);
  });

  it('切にすると、鳴っている音も止まり、そのあとは鳴らない', async () => {
    const player = await startPlayer();
    player.play(['finish']);
    const playing = [...current().sources];
    playing.forEach(({ stop }) => stop.mockClear());
    player.setEnabled(false);

    expect(playing.every(({ stop }) => stop.mock.calls.length > 0)).toBe(true);
    expect(countStarted(() => player.play(['brush']))).toBe(0);
  });

  it('画面が隠れたら止め、次の操作からまた鳴る。止まっているあいだに頼んだ音は、あとからまとめて鳴らない', async () => {
    const player = await startPlayer();
    player.halt();
    player.play(['ink', 'scroll']);
    await settle();

    expect([current().state, current().sources.length]).toEqual(['suspended', 0]);
    player.unlock();
    await settle();
    expect(countStarted(() => player.play(['brush']))).toBe(1);
  });

  it('離れたら（dispose）閉じて、戻ってきたら新しく作る', async () => {
    const player = await startPlayer();
    const first = current();
    player.dispose();
    player.unlock();

    expect([first.state, FakeContext.created.length]).toEqual(['closed', 2]);
  });

  it('音が使えない環境でも、例外を出さない', async () => {
    const attempt = (value: unknown) => {
      installContext(value);
      const player = createSoundPlayer(true);
      player.unlock();
      player.play(['brush']);
      player.halt();
      player.setEnabled(false);
      player.dispose();
    };

    expect(() => attempt(undefined)).not.toThrow();
    expect(() =>
      attempt(
        class {
          constructor() {
            throw new Error('使えない');
          }
        },
      ),
    ).not.toThrow();
  });

  it('鳴らす許可が下りないままでも、待たせず、音をため込まない', async () => {
    FakeContext.blocked = true;
    const player = await startPlayer();
    for (let count = 0; count < 20; count += 1) player.play(['brush']);
    await settle();

    expect(current().sources).toHaveLength(0);
  });
});
