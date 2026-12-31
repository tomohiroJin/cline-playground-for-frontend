/**
 * Air Hockey - アイテムエフェクトのテスト
 */
import { itemEffects, applyItemEffect } from './items';
import { GameState } from './types';
import { entityFactory } from './entities';

/** テスト用のゲーム状態を生成 */
const createTestGameState = (overrides: Partial<GameState> = {}): GameState => ({
  ...entityFactory.createGameState(Math.random, 0),
  ...overrides,
});

describe('Air Hockey - アイテムエフェクト', () => {
  // ── itemEffects.split ────────────────────────────────

  describe('itemEffects.split - パック分裂', () => {
    it('パック1つの場合は3つに分裂する', () => {
      const game = createTestGameState();
      expect(game.pucks).toHaveLength(1);
      const result = itemEffects.split(game);
      expect(result.pucks).toHaveLength(3);
    });

    it('分裂後のパックは元のパック位置付近に生成される', () => {
      const game = createTestGameState();
      const originalX = game.pucks[0].x;
      const result = itemEffects.split(game);
      result.pucks!.forEach((puck) => {
        expect(Math.abs(puck.x - originalX)).toBeLessThanOrEqual(20);
      });
    });

    const pucksOf = (count: number) =>
      Array.from({ length: count }, (_, i) => entityFactory.createPuck(100 + i * 50, 300, i, 2));

    it.each([[2, 4], [3, 5], [4, 5]])('パックが %i つあるときも分裂して %i つになる（上限は5つ）', (before, after) => {
      const game = createTestGameState({ pucks: pucksOf(before) });
      const { pucks } = itemEffects.split(game);
      expect(pucks).toHaveLength(after);
      // 元のパックは、そのまま残る
      expect(pucks!.slice(0, before)).toEqual(game.pucks);
    });

    it('上限に達しているときは分裂せず、「Split!」の表示も出さない', () => {
      const game = createTestGameState({ pucks: pucksOf(5) });
      expect(applyItemEffect(game, { id: 'split' }, 'player', 1000)).toEqual({});
    });

    it('分裂したパックは、軌跡を元のパックと共有しない', () => {
      const [puck] = pucksOf(1);
      const game = createTestGameState({ pucks: [{ ...puck, trail: [{ x: 1, y: 2 }] }] });
      const trails = itemEffects.split(game).pucks!.map(p => p.trail);
      expect(trails).toEqual([[{ x: 1, y: 2 }], undefined, undefined]);
    });
  });

  // ── itemEffects.speed ────────────────────────────────

  describe('itemEffects.speed - スピードアップ', () => {
    it('ターゲットのspeedエフェクトが設定される', () => {
      const game = createTestGameState();
      const result = itemEffects.speed(game, 'player', 1000);
      expect(result.effects!.player.speed).not.toBeNull();
      expect(result.effects!.player.speed!.duration).toBe(8000);
    });

    it('cpu側にもスピードエフェクトが設定できる', () => {
      const game = createTestGameState();
      const result = itemEffects.speed(game, 'cpu', 1000);
      expect(result.effects!.cpu.speed).not.toBeNull();
    });
  });

  // ── itemEffects.invisible ────────────────────────────

  describe('itemEffects.invisible - 透明化', () => {
    it('ターゲットのinvisibleカウントが設定される', () => {
      const game = createTestGameState();
      const result = itemEffects.invisible(game, 'player');
      expect(result.effects!.player.invisible).toBe(5);
    });

    it('cpu側にも透明化が設定できる', () => {
      const game = createTestGameState();
      const result = itemEffects.invisible(game, 'cpu');
      expect(result.effects!.cpu.invisible).toBe(5);
    });
  });

  // ── applyItemEffect ──────────────────────────────────

  describe('applyItemEffect - エフェクト統合適用', () => {
    it('splitアイテムの適用でパック分裂とflashが設定される', () => {
      const game = createTestGameState();
      const now = Date.now();
      const result = applyItemEffect(game, { id: 'split' }, 'player', now);
      expect(result.pucks).toHaveLength(3);
      expect(result.flash).toEqual({ type: 'split', time: now });
    });

    it('speedアイテムの適用でエフェクトとflashが設定される', () => {
      const game = createTestGameState();
      const now = Date.now();
      const result = applyItemEffect(game, { id: 'speed' }, 'player', now);
      expect(result.effects!.player.speed).not.toBeNull();
      expect(result.flash).toEqual({ type: 'speed', time: now });
    });

    it('invisibleアイテムの適用でエフェクトとflashが設定される', () => {
      const game = createTestGameState();
      const now = Date.now();
      const result = applyItemEffect(game, { id: 'invisible' }, 'cpu', now);
      expect(result.effects!.cpu.invisible).toBe(5);
      expect(result.flash).toEqual({ type: 'invisible', time: now });
    });
  });
});

describe('Shield エフェクト', () => {
  it('shield エフェクトがターゲットの shield を有効にする', () => {
    const game = createTestGameState();
    const result = itemEffects.shield(game, 'player');
    expect(result.effects!.player.shield).toBe(true);
  });

  it('shield エフェクトが cpu 側にも適用できる', () => {
    const game = createTestGameState();
    const result = itemEffects.shield(game, 'cpu');
    expect(result.effects!.cpu.shield).toBe(true);
  });
});

describe('Magnet エフェクト', () => {
  it('magnet エフェクトがターゲットの magnet を有効にする', () => {
    const game = createTestGameState();
    const result = itemEffects.magnet(game, 'player', 1000);
    expect(result.effects!.player.magnet).not.toBeNull();
    expect(result.effects!.player.magnet!.duration).toBe(5000);
  });

  it('magnet エフェクトが cpu 側にも適用できる', () => {
    const game = createTestGameState();
    const result = itemEffects.magnet(game, 'cpu', 1000);
    expect(result.effects!.cpu.magnet).not.toBeNull();
  });
});

describe('Big エフェクト', () => {
  it('big エフェクトがターゲットの big を有効にする', () => {
    const game = createTestGameState();
    const result = itemEffects.big(game, 'player', 1000);
    expect(result.effects!.player.big).not.toBeNull();
    expect(result.effects!.player.big!.duration).toBe(8000);
  });

  it('big 発動中にマレット半径が 1.5 倍になる', () => {
    const game = createTestGameState();
    const result = itemEffects.big(game, 'player', 1000);
    expect(result.effects!.player.big!.scale).toBe(1.5);
  });
});

describe('applyItemEffect に新アイテムが統合されている', () => {
  it('shield アイテムの適用でエフェクトと flash が設定される', () => {
    const game = createTestGameState();
    const now = Date.now();
    const result = applyItemEffect(game, { id: 'shield' }, 'player', now);
    expect(result.effects!.player.shield).toBe(true);
    expect(result.flash).toEqual({ type: 'shield', time: now });
  });

  it('magnet アイテムの適用でエフェクトと flash が設定される', () => {
    const game = createTestGameState();
    const now = Date.now();
    const result = applyItemEffect(game, { id: 'magnet' }, 'cpu', now);
    expect(result.effects!.cpu.magnet).not.toBeNull();
    expect(result.flash).toEqual({ type: 'magnet', time: now });
  });

  it('big アイテムの適用でエフェクトと flash が設定される', () => {
    const game = createTestGameState();
    const now = Date.now();
    const result = applyItemEffect(game, { id: 'big' }, 'player', now);
    expect(result.effects!.player.big).not.toBeNull();
    expect(result.flash).toEqual({ type: 'big', time: now });
  });
});

describe('全アイテム', () => {
  it('全アイテムエフェクトがゲーム状態に適用できる', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    const items = ['split', 'speed', 'invisible', 'shield', 'magnet', 'big'] as const;

    for (const itemId of items) {
      const result = applyItemEffect(game, { id: itemId }, 'player', Date.now());
      expect(result).toBeDefined();
      expect(result.flash).toBeDefined();
    }
  });
});

describe('分裂の細かい条件', () => {
  it('止まっているパックは速さ3で左右へ分かれる', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    game.pucks = [entityFactory.createPuck(300, 600, 0, 0)];
    const [, left, right] = itemEffects.split(game).pucks!;
    expect(Math.hypot(left.vx, left.vy)).toBeCloseTo(3);
    expect(Math.hypot(right.vx, right.vy)).toBeCloseTo(3);
  });

  it('元のゲーム状態を変えない', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    const before = JSON.parse(JSON.stringify(game)) as unknown;
    applyItemEffect(game, { id: 'split' }, 'player', 0);
    applyItemEffect(game, { id: 'shield' }, 'cpu', 0);
    expect(JSON.parse(JSON.stringify(game))).toEqual(before);
  });
});

describe('効果の始まりの時刻', () => {
  it.each(['speed', 'magnet', 'big'] as const)('%s は、呼ぶ側が渡した時刻から始まる', (id) => {
    const { effects } = applyItemEffect(createTestGameState(), { id }, 'player', 12_345);
    expect(effects?.player[id]?.start).toBe(12_345);
  });
});
