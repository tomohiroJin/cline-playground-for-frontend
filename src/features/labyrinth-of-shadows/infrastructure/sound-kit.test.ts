import { createSoundKit, playNoiseLayer, startWind } from './sound-kit';

const createNode = () => ({
  connect: jest.fn(), start: jest.fn(), stop: jest.fn(), buffer: null, loop: false, type: '',
  frequency: { value: 0 }, Q: { value: 0 },
  gain: { value: 0, setValueAtTime: jest.fn(), exponentialRampToValueAtTime: jest.fn() },
});

const createContext = () => {
  const sources: ReturnType<typeof createNode>[] = [];
  const ctx = {
    sampleRate: 100, currentTime: 0, destination: {},
    createGain: createNode, createConvolver: createNode, createBiquadFilter: createNode, createOscillator: createNode,
    createBufferSource: () => { const node = createNode(); sources.push(node); return node; },
    createBuffer: (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
  };
  return { ctx: ctx as unknown as AudioContext, sources };
};

describe('効果音の質感', () => {
  test('残響を作れない環境では、出口をそのまま使い、雑音も風も鳴らさない', () => {
    const { ctx, sources } = createContext();
    Reflect.deleteProperty(ctx, 'createConvolver');
    const kit = createSoundKit(ctx);
    playNoiseLayer(ctx, kit, 'footstep', 0.3, kit.output);
    startWind(ctx, kit)();
    expect(kit.output).toBe(ctx.destination);
    expect(sources).toHaveLength(0);
  });

  test('足音には雑音を重ね、鍵の澄んだ音には重ねない', () => {
    const { ctx, sources } = createContext();
    const kit = createSoundKit(ctx);
    playNoiseLayer(ctx, kit, 'key', 0.3, kit.output);
    expect(sources).toHaveLength(0);
    playNoiseLayer(ctx, kit, 'footstep', 0.3, kit.output);
    expect(sources).toHaveLength(1);
    expect(sources[0].stop).toHaveBeenCalled();
  });

  test('風は、返された関数で止まる', () => {
    const { ctx, sources } = createContext();
    const stop = startWind(ctx, createSoundKit(ctx));
    expect(sources[0].stop).not.toHaveBeenCalled();
    stop();
    expect(sources[0].stop).toHaveBeenCalledTimes(1);
  });
});
