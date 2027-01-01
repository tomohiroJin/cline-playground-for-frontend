/**
 * テスト用の AudioContext の代わり（jsdom には無い）。音のもと（雑音・発振）の始まりと終わりだけを数える。本体のコードからは使わない。
 */

type FakeSource = { startedAt?: number; stopsAt?: number };

const createParam = (): object => ({
  value: 0,
  setValueAtTime: () => undefined,
  linearRampToValueAtTime: () => undefined,
  exponentialRampToValueAtTime: () => undefined,
  setTargetAtTime: () => undefined,
  cancelScheduledValues: () => undefined,
});

export type FakeAudio = {
  /** これまでに作られた AudioContext の数 */
  readonly openedCount: () => number;
  /** 閉じていない AudioContext の状態 */
  readonly states: () => ReadonlyArray<string>;
  /** 時計を進める（秒） */
  readonly advance: (seconds: number) => void;
  /** いま鳴っている音のもとの数（閉じた・止めた AudioContext のものは数えない） */
  readonly soundingCount: () => number;
  /** これまでに鳴らし始めた音のもとの数 */
  readonly startedCount: () => number;
  /** 終わりの決まっていない（止めるまで鳴り続ける）音のもとの数 */
  readonly endlessCount: () => number;
  readonly restore: () => void;
};

/** window.AudioContext を差し替える。canStart が false なら、作るときに例外を投げる */
export const installFakeAudio = ({ canStart = true }: { readonly canStart?: boolean } = {}): FakeAudio => {
  const original = window.AudioContext;
  const clock = { now: 0 };
  const contexts: { state: string; readonly sources: FakeSource[] }[] = [];

  const create = (): object => {
    if (!canStart) throw new Error('音の機器が無い');
    const sources: FakeSource[] = [];
    const createNode = (extra: object = {}): object => ({
      connect: () => undefined,
      gain: createParam(),
      frequency: createParam(),
      Q: createParam(),
      ...extra,
    });
    const createSource = (): object => {
      const source: FakeSource = {};
      sources.push(source);
      return createNode({
        start: (at: number) => {
          source.startedAt = at;
        },
        stop: (at: number) => {
          source.stopsAt = at;
        },
      });
    };
    const context = {
      state: 'suspended',
      sources,
      destination: {},
      get currentTime() {
        return clock.now;
      },
      createGain: () => createNode(),
      createBiquadFilter: () => createNode(),
      createOscillator: createSource,
      createBufferSource: createSource,
      createBuffer: (_channels: number, length: number) => {
        const samples = new Float32Array(length);
        return { getChannelData: () => samples };
      },
      resume: () => {
        context.state = 'running';
        return Promise.resolve();
      },
      suspend: () => {
        context.state = 'suspended';
        return Promise.resolve();
      },
      close: () => {
        context.state = 'closed';
        return Promise.resolve();
      },
    };
    contexts.push(context);
    return context;
  };
  window.AudioContext = function FakeAudioContext() {
    return create();
  } as unknown as typeof AudioContext;

  const running = (): ReadonlyArray<FakeSource> => contexts.filter(({ state }) => state === 'running').flatMap(({ sources }) => sources);
  return {
    openedCount: () => contexts.length,
    states: () => contexts.map(({ state }) => state).filter((state) => state !== 'closed'),
    advance: (seconds) => {
      clock.now += seconds;
    },
    soundingCount: () => running().filter(({ stopsAt = Infinity }) => stopsAt > clock.now).length,
    startedCount: () => contexts.flatMap(({ sources }) => sources).filter(({ startedAt }) => startedAt !== undefined).length,
    endlessCount: () => running().filter(({ stopsAt }) => stopsAt === undefined).length,
    restore: () => {
      window.AudioContext = original;
    },
  };
};
