import { GAME_BALANCE } from '../constants';
import type { ToolType } from '../types';
import { GameStateBuilder } from '../../test-helpers/game-state-builder';
import { createSeededRandom } from '../../../../tests/seeded-random';
import { drawBoxContent, isSheltered, shuffleTools, TOOL_TYPES, tryUseTool, updatePlaced } from './tools';

const withTool = (tool?: ToolType) => {
  const g = GameStateBuilder.create('NORMAL').build();
  g.tool = tool;
  return g;
};

describe('道具を使う', () => {
  test('何も持っていなければ、何も起きない', () => {
    expect(tryUseTool(withTool())).toBeUndefined();
  });

  test('加速はその場で効き、手が空く', () => {
    const g = withTool('speed');
    expect(tryUseTool(g)).toBe('speed');
    expect(g.speedBoost).toBe(GAME_BALANCE.timing.SPEED_BOOST_DURATION);
    expect(g.tool).toBeUndefined();
    expect(g.stats.toolsUsed).toBe(1);
  });

  test.each([['隠れ中', { hiding: true }], ['効果中', { speedBoost: 5000 }]])('加速は、%sには使えず、手に残る', (_, state) => {
    const g = Object.assign(withTool('speed'), state);
    expect(tryUseTool(g)).toBeUndefined();
    expect(g.tool).toBe('speed');
  });

  test('蝋燭を置くと、消えるまでその場で隠れられる', () => {
    const g = withTool('candle');
    expect(isSheltered(g)).toBe(false);
    tryUseTool(g);
    expect(isSheltered(g)).toBe(true);
    expect(updatePlaced(g, GAME_BALANCE.tool.CANDLE_DURATION).candleOut).toBe(true);
    expect(isSheltered(g)).toBe(false);
  });

  test('追っていない影は、蝋燭のあるセルを避けて歩く。燃え尽きると元に戻る', () => {
    const g = withTool('candle');
    const isBlocked = () => g.searchMaze?.[Math.floor(g.player.y)][Math.floor(g.player.x)] === 1;
    tryUseTool(g);
    expect(isBlocked()).toBe(true);
    updatePlaced(g, GAME_BALANCE.tool.CANDLE_DURATION);
    expect(isBlocked()).toBe(false);
  });

  test('札は、影が踏むと、そばの影もまとめて封じて消える', () => {
    const g = withTool('ward');
    tryUseTool(g);
    const { x, y } = g.player;
    expect(updatePlaced(g, 60000).sealed).toBe(false);
    const both = GameStateBuilder.create().withEnemy('chaser', { x, y }).withEnemy('chaser', { x: x + 2, y }).withEnemy('wanderer', { x: x + 6, y }).build().enemies;
    g.enemies = both;
    expect(updatePlaced(g, 16).sealed).toBe(true);
    expect(both.map(e => e.active)).toEqual([false, false, true]);
    expect(g.placed).toEqual([]);
  });

  test('鈴は、少し後から決まった回数だけ鳴る', () => {
    const g = withTool('bell');
    tryUseTool(g);
    const rings: number[] = [];
    for (let t = 0; t < 30000; t += 100) if (updatePlaced(g, 100).noise) rings.push(t);
    expect(rings).toHaveLength(GAME_BALANCE.tool.BELL_RINGS);
    expect(rings[0]).toBeGreaterThanOrEqual(GAME_BALANCE.tool.BELL_DELAY - 100);
  });
});

test('始めの道具は、どれも出る', () => {
  const firsts = new Set(Array.from({ length: 60 }, (_, i) => shuffleTools(createSeededRandom(i))[0]));
  expect([...firsts].sort()).toEqual([...TOOL_TYPES].sort());
});

test('？箱の罠の割合は、夜ごとの割合に従う', () => {
  const random = createSeededRandom(1);
  const traps = Array.from({ length: 2000 }, () => drawBoxContent(0.4, random)).filter(c => c === 'noise').length;
  expect(traps / 2000).toBeCloseTo(0.4, 1);
});
