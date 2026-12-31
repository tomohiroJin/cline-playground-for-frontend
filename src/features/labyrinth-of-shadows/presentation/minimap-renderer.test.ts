import { minimapRenderer, MinimapData } from './minimap-renderer';
import { GameStateBuilder } from '../test-helpers/game-state-builder';

/** arc 呼び出し座標を記録する CanvasRenderingContext2D スタブ */
const createCtxStub = () => {
  const arcs: Array<{ x: number; y: number }> = [];
  const ctx = {
    clearRect: jest.fn(), fillRect: jest.fn(), beginPath: jest.fn(), fill: jest.fn(),
    arc: jest.fn((x: number, y: number) => arcs.push({ x, y })),
    globalAlpha: 1, fillStyle: '', shadowColor: '', shadowBlur: 0,
  } as unknown as CanvasRenderingContext2D;
  return { ctx, arcs };
};

/** 未探索セル (5,5) に敵を1体配置した MinimapData を生成する */
const makeData = (overrides: Partial<MinimapData>): MinimapData => {
  const g = GameStateBuilder.create()
    .withEnemy('wanderer', { x: 5.5, y: 5.5, active: true })
    .build();
  return {
    maze: g.maze, player: g.player, exit: g.exit, hideSpots: [], items: [], enemies: g.enemies,
    keys: 0, reqKeys: 2, explored: { '1,1': true }, time: 0, enemyReveal: false,
    ...overrides,
  };
};

describe('minimapRenderer 敵表示', () => {
  test('通常時: 未探索セルの敵は描画されない', () => {
    const { ctx, arcs } = createCtxStub();
    minimapRenderer.render(ctx, makeData({ enemyReveal: false }));
    // プレイヤー分の arc のみ（敵の arc = 5.5*CELL(4) = 22 が存在しない）
    expect(arcs.some(a => a.x === 22 && a.y === 22)).toBe(false);
  });

  test('地図効果中: 未探索セルの敵も描画される', () => {
    const { ctx, arcs } = createCtxStub();
    minimapRenderer.render(ctx, makeData({ enemyReveal: true }));
    expect(arcs.some(a => a.x === 22 && a.y === 22)).toBe(true);
  });

  test('通常時でも探索済みセルの敵は描画される', () => {
    const { ctx, arcs } = createCtxStub();
    minimapRenderer.render(ctx, makeData({ enemyReveal: false, explored: { '5,5': true } }));
    expect(arcs.some(a => a.x === 22 && a.y === 22)).toBe(true);
  });
});

test('隠れ場所は、探索済みのセルにあるものだけ描画される', () => {
  const countFillsAtSpot = (explored: Record<string, boolean>) => {
    const { ctx } = createCtxStub();
    minimapRenderer.render(ctx, makeData({ hideSpots: [{ x: 5.5, y: 5.5 }], explored }));
    return jest.mocked(ctx.fillRect).mock.calls.filter(([x, y]) => x === 20 && y === 20).length;
  };

  // 1回は迷路の床、もう1回が隠れ場所
  expect(countFillsAtSpot({})).toBe(1);
  expect(countFillsAtSpot({ '5,5': true })).toBe(2);
});

test('疑われた隠れ場所と、手記の場所は、探索していなくても描画される', () => {
  const { ctx } = createCtxStub();
  const spot = { x: 5.5, y: 5.5 };
  minimapRenderer.render(ctx, makeData({
    hideSpots: [spot], suspectedSpot: spot, notes: [{ id: 0, x: 3, y: 5, got: false }], explored: {},
  }));
  const fills = jest.mocked(ctx.fillRect).mock.calls;
  expect(fills.filter(([x, y]) => x === 20 && y === 20)).toHaveLength(2);
  expect(fills).toContainEqual([13, 20, 2, 4]);
});
