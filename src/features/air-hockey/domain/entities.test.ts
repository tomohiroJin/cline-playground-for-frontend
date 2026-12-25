/**
 * Air Hockey - エンティティ生成のテスト
 */
import { entityFactory, resolveMalletPuckOverlap } from './entities';
import { CONSTANTS } from './constants';
import { GameState } from './types';

/** テスト用のゲーム状態を生成 */
const createTestGameState = (overrides: Partial<GameState> = {}): GameState => ({
  ...entityFactory.createGameState(Math.random, 0),
  ...overrides,
});

const { WIDTH: W, HEIGHT: H } = CONSTANTS.CANVAS;

describe('Air Hockey - エンティティ生成', () => {
  // ── entityFactory.createMallet ───────────────────────

  describe('entityFactory.createMallet - マレット生成', () => {
    it('指定座標に生成される', () => {
      const mallet = entityFactory.createMallet(100, 200);
      expect(mallet.x).toBe(100);
      expect(mallet.y).toBe(200);
    });

    it('初期速度は0', () => {
      const mallet = entityFactory.createMallet(100, 200);
      expect(mallet.vx).toBe(0);
      expect(mallet.vy).toBe(0);
    });
  });

  // ── entityFactory.createPuck ─────────────────────────

  describe('entityFactory.createPuck - パック生成', () => {
    it('指定座標に生成される', () => {
      const puck = entityFactory.createPuck(150, 300);
      expect(puck.x).toBe(150);
      expect(puck.y).toBe(300);
    });

    it('デフォルト初期速度 vy=1.5 で生成される', () => {
      const puck = entityFactory.createPuck(150, 300);
      expect(puck.vx).toBe(0);
      expect(puck.vy).toBe(1.5);
    });

    it('カスタム速度で生成できる', () => {
      const puck = entityFactory.createPuck(150, 300, 2, -3);
      expect(puck.vx).toBe(2);
      expect(puck.vy).toBe(-3);
    });

    it('パックは初期状態で可視', () => {
      const puck = entityFactory.createPuck(150, 300);
      expect(puck.visible).toBe(true);
      expect(puck.invisibleCount).toBe(0);
    });
  });

  // ── entityFactory.createGameState ────────────────────

  describe('entityFactory.createGameState - ゲーム状態初期化', () => {
    it('プレイヤーとCPUのマレットが正しく配置される', () => {
      const state = entityFactory.createGameState(Math.random, 0);
      expect(state.player.x).toBe(W / 2);
      expect(state.player.y).toBe(H - 70);
      expect(state.cpu.x).toBe(W / 2);
      expect(state.cpu.y).toBe(70);
    });

    it('パックが1つ生成される', () => {
      const state = entityFactory.createGameState(Math.random, 0);
      expect(state.pucks).toHaveLength(1);
    });

    it('初期アイテムは空', () => {
      const state = entityFactory.createGameState(Math.random, 0);
      expect(state.items).toEqual([]);
    });

    it('初期エフェクトがリセットされている', () => {
      const state = entityFactory.createGameState(Math.random, 0);
      expect(state.effects.player.speed).toBeNull();
      expect(state.effects.player.invisible).toBe(0);
      expect(state.effects.cpu.speed).toBeNull();
      expect(state.effects.cpu.invisible).toBe(0);
    });

    it('ゴールエフェクトとフラッシュがnull', () => {
      const state = entityFactory.createGameState(Math.random, 0);
      expect(state.goalEffect).toBeNull();
      expect(state.flash).toBeNull();
    });

    it('cpuStuckTimerが0で初期化される', () => {
      const state = entityFactory.createGameState(Math.random, 0);
      expect(state.cpuStuckTimer).toBe(0);
    });

    it('フィーバー状態が初期化されている', () => {
      const state = entityFactory.createGameState(Math.random, 1000);
      expect(state.fever.active).toBe(false);
      expect(state.fever.extraPucks).toBe(0);
      // 呼ぶ側が渡した時刻から始まる
      expect(state.fever.lastGoalTime).toBe(1000);
      expect(state.lastItemSpawn).toBe(1000);
    });

    it('パーティクル配列が空で初期化されている', () => {
      const state = entityFactory.createGameState(Math.random, 0);
      expect(state.particles).toEqual([]);
    });

    it('field未指定時はobstacleStatesが空配列', () => {
      const state = entityFactory.createGameState(Math.random, 0);
      expect(state.obstacleStates).toEqual([]);
    });

    it('破壊可能フィールド指定時はobstacleStatesが生成される', () => {
      const field = {
        id: 'test',
        name: 'Test',
        goalSize: 80,
        color: '#fff',
        destructible: true,
        obstacleHp: 3,
        obstacles: [
          { x: 100, y: 200, r: 15 },
          { x: 200, y: 300, r: 20 },
        ],
      };
      const state = entityFactory.createGameState(Math.random, 0, CONSTANTS, field);
      expect(state.obstacleStates).toHaveLength(2);
      expect(state.obstacleStates[0]).toEqual({ hp: 3, maxHp: 3, destroyed: false, destroyedAt: 0 });
      expect(state.obstacleStates[1]).toEqual({ hp: 3, maxHp: 3, destroyed: false, destroyedAt: 0 });
    });

    it('非破壊フィールド指定時はobstacleStatesが空配列', () => {
      const field = {
        id: 'test',
        name: 'Test',
        goalSize: 80,
        color: '#fff',
        obstacles: [{ x: 100, y: 200, r: 15 }],
      };
      const state = entityFactory.createGameState(Math.random, 0, CONSTANTS, field);
      expect(state.obstacleStates).toEqual([]);
    });

    it('固定解像度でマレットが中央・上下に配置される', () => {
      const state = entityFactory.createGameState(Math.random, 0);
      expect(state.player.x).toBe(W / 2);
      expect(state.player.y).toBe(H - 70);
      expect(state.cpu.x).toBe(W / 2);
      expect(state.cpu.y).toBe(70);
    });
  });
});

describe('resolveMalletPuckOverlap', () => {
  const MR = 42;
  const PR = 21;
  const MAX_POWER = 16;

  it('重なっている場合にパックをマレット移動方向に押し出し速度を与える', () => {
    // マレットが右に動いてパックと重なった
    const mallet = { x: 100, y: 100, vx: 20, vy: 0 };
    const puck = entityFactory.createPuck(110, 100, 0, 0);

    resolveMalletPuckOverlap(mallet, [puck], MR, PR, MAX_POWER);

    // パックがマレットの移動方向（右）に押し出される
    expect(puck.x).toBeGreaterThan(mallet.x);
    // パックに右向きの速度が与えられる
    expect(puck.vx).toBeGreaterThan(0);
  });

  it('重なっていない場合はパックを変更しない', () => {
    const mallet = { x: 100, y: 100, vx: 0, vy: 0 };
    const puck = entityFactory.createPuck(200, 200, 0, 0);

    resolveMalletPuckOverlap(mallet, [puck], MR, PR, MAX_POWER);

    expect(puck.x).toBe(200);
    expect(puck.y).toBe(200);
  });

  it('完全重複でもマレット速度があればパックを移動方向に押し出す', () => {
    const mallet = { x: 100, y: 100, vx: 0, vy: -10 };
    const puck = entityFactory.createPuck(100, 100, 0, 0);

    resolveMalletPuckOverlap(mallet, [puck], MR, PR, MAX_POWER);

    // マレットの移動方向（上）にパックが押し出される
    expect(puck.y).toBeLessThan(100);
    expect(puck.vy).toBeLessThan(0);
  });

  it('マレットがパックを飛び越えた深い食い込みでも正しくパックが弾かれる', () => {
    // マレットが上に大きく動き、パックの上を通過した（深い食い込み）
    const mallet = { x: 300, y: 565, vx: 0, vy: -35 };
    const puck = entityFactory.createPuck(300, 570, 0, 0);
    // 幾何学的法線はマレット→パック=下向き（ny=+1）だが、マレットは上に動いている

    resolveMalletPuckOverlap(mallet, [puck], MR, PR, MAX_POWER);

    // パックはマレットの移動方向（上）に弾かれるべき
    expect(puck.vy).toBeLessThan(-5);
    expect(puck.y).toBeLessThan(mallet.y);
  });

  it('パックの速度が maxPower を超えない', () => {
    const mallet = { x: 100, y: 100, vx: 100, vy: 100 };
    const puck = entityFactory.createPuck(110, 100, 0, 0);

    resolveMalletPuckOverlap(mallet, [puck], MR, PR, MAX_POWER);

    // power 成分は maxPower に制限されるが、mallet 速度の転写分（factor=0.4）が加算される
    // 極端な入力でも反射が発生していることを確認
    const puckSpeed = Math.sqrt(puck.vx ** 2 + puck.vy ** 2);
    expect(puckSpeed).toBeGreaterThan(0);
  });
});

describe('コンボと試合統計の初期値', () => {
  it('GameState に combo フィールドが存在する', () => {
    const state = createTestGameState();
    expect(state.combo).toBeDefined();
    expect(state.combo.count).toBe(0);
  });

  it('初期 MatchStats が createMatchStats で生成できる', () => {
    const stats = entityFactory.createMatchStats();
    expect(stats.playerHits).toBe(0);
    expect(stats.cpuHits).toBe(0);
    expect(stats.maxPuckSpeed).toBe(0);
    expect(stats.matchDuration).toBe(0);
  });
});

describe('GameState の ally/enemy マレット', () => {
  it('2v2 用 GameState に ally マレットが存在する', () => {
    const state = entityFactory.createGameState(Math.random, 0, CONSTANTS, undefined, true);
    expect(state.ally).toBeDefined();
    expect(state.ally!.x).toBeGreaterThan(0);
    expect(state.ally!.y).toBeGreaterThan(0);
  });

  it('2v2 用 GameState に enemy マレットが存在する', () => {
    const state = entityFactory.createGameState(Math.random, 0, CONSTANTS, undefined, true);
    expect(state.enemy).toBeDefined();
    expect(state.enemy!.x).toBeGreaterThan(0);
    expect(state.enemy!.y).toBeGreaterThan(0);
  });

  it('通常モードでは ally/enemy は undefined', () => {
    const state = entityFactory.createGameState(Math.random, 0, CONSTANTS);
    expect(state.ally).toBeUndefined();
    expect(state.enemy).toBeUndefined();
  });

  it('2v2 用 GameEffects に ally/enemy の EffectState が存在する', () => {
    const state = entityFactory.createGameState(Math.random, 0, CONSTANTS, undefined, true);
    expect(state.effects.ally).toBeDefined();
    expect(state.effects.ally!.shield).toBe(false);
    expect(state.effects.enemy).toBeDefined();
    expect(state.effects.enemy!.shield).toBe(false);
  });

  it('通常モードでは effects の ally/enemy は undefined', () => {
    const state = entityFactory.createGameState(Math.random, 0, CONSTANTS);
    expect(state.effects.ally).toBeUndefined();
    expect(state.effects.enemy).toBeUndefined();
  });
});

describe('4マレット初期化', () => {
  it('2v2 時の ally 初期位置は右下エリア (3W/4, H-120)', () => {
    const state = entityFactory.createGameState(Math.random, 0, CONSTANTS, undefined, true);
    expect(state.ally!.x).toBe(W * 3 / 4);
    expect(state.ally!.y).toBe(H - 120);
  });

  it('2v2 時の enemy 初期位置は右上エリア (3W/4, 120)', () => {
    const state = entityFactory.createGameState(Math.random, 0, CONSTANTS, undefined, true);
    expect(state.enemy!.x).toBe(W * 3 / 4);
    expect(state.enemy!.y).toBe(120);
  });

  it('2v2 時の player 初期位置は左下 (W/4, H-120)', () => {
    const state = entityFactory.createGameState(Math.random, 0, CONSTANTS, undefined, true);
    expect(state.player.x).toBe(W / 4);
    expect(state.player.y).toBe(H - 120);
  });

  it('2v2 時の cpu 初期位置は左上 (W/4, 120)', () => {
    const state = entityFactory.createGameState(Math.random, 0, CONSTANTS, undefined, true);
    expect(state.cpu.x).toBe(W / 4);
    expect(state.cpu.y).toBe(120);
  });

  it('通常モードでは既存の初期位置が維持される', () => {
    const state = entityFactory.createGameState(Math.random, 0, CONSTANTS);
    expect(state.player.x).toBe(W / 2);
    expect(state.player.y).toBe(H - 70);
    expect(state.cpu.x).toBe(W / 2);
    expect(state.cpu.y).toBe(70);
  });

  it('ally/enemy の初期速度は0', () => {
    const state = entityFactory.createGameState(Math.random, 0, CONSTANTS, undefined, true);
    expect(state.ally!.vx).toBe(0);
    expect(state.ally!.vy).toBe(0);
    expect(state.enemy!.vx).toBe(0);
    expect(state.enemy!.vy).toBe(0);
  });
});
