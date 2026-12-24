/**
 * Air Hockey - アイテムエフェクトのテスト
 */
import { ItemEffects, applyItemEffect } from './items';
import { GameState } from './types';
import { EntityFactory } from './entities';

/** テスト用のゲーム状態を生成 */
const createTestGameState = (overrides: Partial<GameState> = {}): GameState => ({
  ...EntityFactory.createGameState(),
  ...overrides,
});

describe('Air Hockey - アイテムエフェクト', () => {
  // ── ItemEffects.split ────────────────────────────────

  describe('ItemEffects.split - パック分裂', () => {
    it('パック1つの場合は3つに分裂する', () => {
      const game = createTestGameState();
      expect(game.pucks).toHaveLength(1);
      const result = ItemEffects.split(game);
      expect(result.pucks).toHaveLength(3);
    });

    it('分裂後のパックは元のパック位置付近に生成される', () => {
      const game = createTestGameState();
      const originalX = game.pucks[0].x;
      const result = ItemEffects.split(game);
      result.pucks!.forEach((puck) => {
        expect(Math.abs(puck.x - originalX)).toBeLessThanOrEqual(20);
      });
    });

    it('既に複数パックの場合は分裂しない', () => {
      const game = createTestGameState({
        pucks: [
          EntityFactory.createPuck(100, 300),
          EntityFactory.createPuck(200, 300),
        ],
      });
      const result = ItemEffects.split(game);
      expect(result.pucks).toBeUndefined();
    });
  });

  // ── ItemEffects.speed ────────────────────────────────

  describe('ItemEffects.speed - スピードアップ', () => {
    it('ターゲットのspeedエフェクトが設定される', () => {
      const game = createTestGameState();
      const result = ItemEffects.speed(game, 'player');
      expect(result.effects!.player.speed).not.toBeNull();
      expect(result.effects!.player.speed!.duration).toBe(8000);
    });

    it('cpu側にもスピードエフェクトが設定できる', () => {
      const game = createTestGameState();
      const result = ItemEffects.speed(game, 'cpu');
      expect(result.effects!.cpu.speed).not.toBeNull();
    });
  });

  // ── ItemEffects.invisible ────────────────────────────

  describe('ItemEffects.invisible - 透明化', () => {
    it('ターゲットのinvisibleカウントが設定される', () => {
      const game = createTestGameState();
      const result = ItemEffects.invisible(game, 'player');
      expect(result.effects!.player.invisible).toBe(5);
    });

    it('cpu側にも透明化が設定できる', () => {
      const game = createTestGameState();
      const result = ItemEffects.invisible(game, 'cpu');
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
    const result = ItemEffects.shield(game, 'player');
    expect(result.effects!.player.shield).toBe(true);
  });

  it('shield エフェクトが cpu 側にも適用できる', () => {
    const game = createTestGameState();
    const result = ItemEffects.shield(game, 'cpu');
    expect(result.effects!.cpu.shield).toBe(true);
  });
});

describe('Magnet エフェクト', () => {
  it('magnet エフェクトがターゲットの magnet を有効にする', () => {
    const game = createTestGameState();
    const result = ItemEffects.magnet(game, 'player');
    expect(result.effects!.player.magnet).not.toBeNull();
    expect(result.effects!.player.magnet!.duration).toBe(5000);
  });

  it('magnet エフェクトが cpu 側にも適用できる', () => {
    const game = createTestGameState();
    const result = ItemEffects.magnet(game, 'cpu');
    expect(result.effects!.cpu.magnet).not.toBeNull();
  });
});

describe('Big エフェクト', () => {
  it('big エフェクトがターゲットの big を有効にする', () => {
    const game = createTestGameState();
    const result = ItemEffects.big(game, 'player');
    expect(result.effects!.player.big).not.toBeNull();
    expect(result.effects!.player.big!.duration).toBe(8000);
  });

  it('big 発動中にマレット半径が 1.5 倍になる', () => {
    const game = createTestGameState();
    const result = ItemEffects.big(game, 'player');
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
    const game = EntityFactory.createGameState();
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
    const game = EntityFactory.createGameState();
    game.pucks = [EntityFactory.createPuck(300, 600, 0, 0)];
    const [, left, right] = ItemEffects.split(game).pucks!;
    expect(Math.hypot(left.vx, left.vy)).toBeCloseTo(3);
    expect(Math.hypot(right.vx, right.vy)).toBeCloseTo(3);
  });

  it('元のゲーム状態を変えない', () => {
    const game = EntityFactory.createGameState();
    const before = JSON.parse(JSON.stringify(game)) as unknown;
    applyItemEffect(game, { id: 'split' }, 'player', 0);
    applyItemEffect(game, { id: 'shield' }, 'cpu', 0);
    expect(JSON.parse(JSON.stringify(game))).toEqual(before);
  });
});
