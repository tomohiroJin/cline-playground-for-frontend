import { cpuAi, applyAdaptability, findMostDangerousPuck } from './ai';
import { aimShot, applyDeflectionBias } from './physics';
import { entityFactory } from './entities';
import { CONSTANTS } from './constants';
import { AI_BEHAVIOR_PRESETS, type AiBehaviorConfig } from './story-balance';
import type { AiPlayStyle } from './character-ai-profiles';
import { DEFAULT_PLAY_STYLE } from './character-ai-profiles';
import { getStoryStageBalance, createStageConstants } from './story-balance';
import type { Difficulty } from './types';

/** テスト用ヘルパー: デフォルトを基にプレイスタイルを生成 */
const createPlayStyle = (overrides?: Partial<AiPlayStyle>): AiPlayStyle => ({
  ...DEFAULT_PLAY_STYLE,
  ...overrides,
});

/** テスト用ヘルパー: デフォルトを基に AI 設定を生成 */
const createConfig = (overrides?: Partial<AiBehaviorConfig>): AiBehaviorConfig => ({
  maxSpeed: 4.7,
  predictionFactor: 8,
  wobble: 0,
  skipRate: 0,
  centerWeight: 0,
  wallBounce: false,
  ...overrides,
});

const { WIDTH: W } = CONSTANTS.CANVAS;

describe('cpuAi Module', () => {
  it('should target puck when threatening goal', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    game.pucks[0].y = 200;
    game.pucks[0].vy = -5;
    game.pucks[0].x = 100;
    game.pucks[0].vx = 0;

    const diff = 'normal';
    // normal プリセットには regular プロファイル（sidePreference=0.1, lateralOscillation=10）が設定されている。
    // now=0 で sin(0)=0 → 揺さぶりオフセット 0。
    // sidePreference=0.1 により、ターゲット X はパック位置から右方向にわずかにオフセットされる。
    const now = 0;

    const result = cpuAi.updateWithBehavior(Math.random, game, AI_BEHAVIOR_PRESETS[diff], now);

    expect(result).not.toBeNull();
    expect(result?.cpuTarget).not.toBeNull();
    // sidePreference=0.1 で右にオフセットされるため、パック x=100 より大きくなる
    expect(result?.cpuTarget?.x).toBeGreaterThanOrEqual(100);
    expect(result?.cpuTarget?.x).toBeLessThan(120);
  });

  it('should return to home position if out of bounds', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    game.cpu.x = 10;

    const result = cpuAi.updateWithBehavior(Math.random, game, AI_BEHAVIOR_PRESETS.normal, 1000);

    expect(result).not.toBeNull();
    const target = cpuAi.calculateTargetWithBehavior(Math.random, game, AI_BEHAVIOR_PRESETS.normal, 1000);
    expect(target.x).toBe(W / 2);
    expect(target.y).toBe(80);
  });

  describe('プレイスタイル拡張', () => {
    /** パックが CPU 側に向かっている状態を作るヘルパー */
    const makePuckComingTowardCpu = (game: ReturnType<typeof entityFactory.createGameState>) => {
      game.pucks[0].x = 300;
      game.pucks[0].y = 250;
      game.pucks[0].vy = -5;
      game.pucks[0].vx = 0;
    };

    it('playStyle 未設定時は既存動作と同一（後方互換）', () => {
      // Arrange
      const game = entityFactory.createGameState(Math.random, 0);
      makePuckComingTowardCpu(game);
      const configWithoutStyle = createConfig();
      const configWithStyle = createConfig({ playStyle: createPlayStyle() });

      // Act
      const targetWithout = cpuAi.calculateTargetWithBehavior(Math.random, game, configWithoutStyle, 1000);
      const targetWith = cpuAi.calculateTargetWithBehavior(Math.random, game, configWithStyle, 1000);

      // Assert: プレイスタイルが DEFAULT 相当なら X は同一
      expect(targetWith.x).toBeCloseTo(targetWithout.x, 0);
    });

    it('lateralOscillation > 0 でターゲット X が時間によって変動する', () => {
      // Arrange
      const game = entityFactory.createGameState(Math.random, 0);
      makePuckComingTowardCpu(game);
      const config = createConfig({
        playStyle: createPlayStyle({ lateralOscillation: 40, lateralPeriod: 2000 }),
      });

      // Act: sin の位相が異なる now 値で計算
      const target1 = cpuAi.calculateTargetWithBehavior(Math.random, game, config, 0);
      const target2 = cpuAi.calculateTargetWithBehavior(Math.random, game, config, 500);

      // Assert: 異なる時刻で X が異なる（sin(0)=0, sin(π/2)=1）
      expect(target1.x).not.toBeCloseTo(target2.x, 0);
    });

    it('lateralOscillation = 0 でターゲット X が安定している', () => {
      // Arrange
      const game = entityFactory.createGameState(Math.random, 0);
      makePuckComingTowardCpu(game);
      const config = createConfig({ playStyle: createPlayStyle() });

      // Act
      const target1 = cpuAi.calculateTargetWithBehavior(Math.random, game, config, 0);
      const target2 = cpuAi.calculateTargetWithBehavior(Math.random, game, config, 500);

      // Assert: 揺さぶりなし → 同じ X
      expect(target1.x).toBe(target2.x);
    });

    it('aggressiveness = 0 でゴール近くに留まる（小さい Y）', () => {
      // Arrange
      const game = entityFactory.createGameState(Math.random, 0);
      makePuckComingTowardCpu(game);
      const configDefensive = createConfig({
        playStyle: createPlayStyle({ aggressiveness: 0 }),
      });

      // Act
      const target = cpuAi.calculateTargetWithBehavior(Math.random, game, configDefensive, 1000);

      // Assert: 守備的 → Y が小さい（ゴール近く）
      expect(target.y).toBeLessThan(200);
    });

    it('aggressiveness = 1 で前に出る（大きい Y）', () => {
      // Arrange
      const game = entityFactory.createGameState(Math.random, 0);
      makePuckComingTowardCpu(game);
      const configAggressive = createConfig({
        playStyle: createPlayStyle({ aggressiveness: 1 }),
      });
      const configDefensive = createConfig({
        playStyle: createPlayStyle({ aggressiveness: 0 }),
      });

      // Act
      const targetAggressive = cpuAi.calculateTargetWithBehavior(Math.random, game, configAggressive, 1000);
      const targetDefensive = cpuAi.calculateTargetWithBehavior(Math.random, game, configDefensive, 1000);

      // Assert: 攻撃的 → 守備的より Y が大きい（前に出ている）
      expect(targetAggressive.y).toBeGreaterThan(targetDefensive.y);
    });

    it('adaptability > 0 でスコア差に応じて maxSpeed が増加する', () => {
      // Arrange
      const game = entityFactory.createGameState(Math.random, 0);
      makePuckComingTowardCpu(game);
      const config = createConfig({
        maxSpeed: 4.0,
        wobble: 10,
        playStyle: createPlayStyle({ adaptability: 0.8 }),
      });

      // Act: scoreDiff = 3（CPU が 3 点負けている）
      const resultWith = cpuAi.updateWithBehavior(Math.random, game, config, 1000, CONSTANTS, 3);
      const resultWithout = cpuAi.updateWithBehavior(Math.random, game, config, 1000, CONSTANTS, 0);

      // Assert: scoreDiff > 0 で速度が増加（上限まで動く距離が長くなる）
      // updateWithBehavior は速度を変えた設定で動作するため、速度ベクトルの大きさを比較
      expect(resultWith).not.toBeNull();
      expect(resultWithout).not.toBeNull();
      const speedWith = Math.hypot(resultWith!.cpu.vx, resultWith!.cpu.vy);
      const speedWithout = Math.hypot(resultWithout!.cpu.vx, resultWithout!.cpu.vy);
      expect(speedWith).toBeGreaterThanOrEqual(speedWithout);
    });

    it('adaptability = 0 でスコア差に関係なく速度が変わらない', () => {
      // Arrange
      const game = entityFactory.createGameState(Math.random, 0);
      makePuckComingTowardCpu(game);
      const config = createConfig({
        maxSpeed: 4.0,
        playStyle: createPlayStyle({ adaptability: 0 }),
      });

      // Act
      const resultWith = cpuAi.updateWithBehavior(Math.random, game, config, 1000, CONSTANTS, 3);
      const resultWithout = cpuAi.updateWithBehavior(Math.random, game, config, 1000, CONSTANTS, 0);

      // Assert: adaptability = 0 → 速度変化なし
      expect(resultWith).not.toBeNull();
      expect(resultWithout).not.toBeNull();
      const speedWith = Math.hypot(resultWith!.cpu.vx, resultWith!.cpu.vy);
      const speedWithout = Math.hypot(resultWithout!.cpu.vx, resultWithout!.cpu.vy);
      expect(speedWith).toBeCloseTo(speedWithout, 5);
    });

    it('scoreDiff = 0 で適応が発動しない', () => {
      // Arrange
      const game = entityFactory.createGameState(Math.random, 0);
      makePuckComingTowardCpu(game);
      const config = createConfig({
        maxSpeed: 4.0,
        playStyle: createPlayStyle({ adaptability: 1.0 }),
      });

      // Act
      const resultZero = cpuAi.updateWithBehavior(Math.random, game, config, 1000, CONSTANTS, 0);
      const resultNoArg = cpuAi.updateWithBehavior(Math.random, game, config, 1000, CONSTANTS);

      // Assert: scoreDiff = 0 でも undefined でも同じ動作
      expect(resultZero).not.toBeNull();
      expect(resultNoArg).not.toBeNull();
      const speedZero = Math.hypot(resultZero!.cpu.vx, resultZero!.cpu.vy);
      const speedNoArg = Math.hypot(resultNoArg!.cpu.vx, resultNoArg!.cpu.vy);
      expect(speedZero).toBeCloseTo(speedNoArg, 5);
    });
  });

  describe('applyAdaptability 単体テスト', () => {
    it('adaptability > 0, scoreDiff > 0 で maxSpeed が増加する', () => {
      const config = createConfig({
        maxSpeed: 4.0,
        predictionFactor: 8,
        wobble: 10,
        playStyle: createPlayStyle({ adaptability: 1.0 }),
      });
      const result = applyAdaptability(config, 3);
      expect(result.maxSpeed).toBeGreaterThan(config.maxSpeed);
      expect(result.predictionFactor).toBeGreaterThan(config.predictionFactor);
      expect(result.wobble).toBeLessThan(config.wobble);
    });

    it('adaptability = 0 の場合は元の config をそのまま返す', () => {
      const config = createConfig({
        maxSpeed: 4.0,
        playStyle: createPlayStyle({ adaptability: 0 }),
      });
      const result = applyAdaptability(config, 3);
      expect(result).toBe(config);
    });

    it('scoreDiff = 0 の場合は元の config をそのまま返す', () => {
      const config = createConfig({
        maxSpeed: 4.0,
        playStyle: createPlayStyle({ adaptability: 1.0 }),
      });
      const result = applyAdaptability(config, 0);
      expect(result).toBe(config);
    });

    it('scoreDiff が 3 を超えても boost は上限で頭打ちになる', () => {
      const config = createConfig({
        maxSpeed: 4.0,
        playStyle: createPlayStyle({ adaptability: 1.0 }),
      });
      const result3 = applyAdaptability(config, 3);
      const result10 = applyAdaptability(config, 10);
      expect(result3.maxSpeed).toBeCloseTo(result10.maxSpeed, 5);
    });

    it('playStyle 未設定時は DEFAULT_PLAY_STYLE（adaptability=0）でフォールバックする', () => {
      const config = createConfig();
      const result = applyAdaptability(config, 3);
      expect(result).toBe(config);
    });
  });

  describe('スタック検出', () => {
    it('移動量が極小だとcpuStuckTimerが記録される', () => {
      const game = entityFactory.createGameState(Math.random, 0);
      game.cpu.x = 120;
      game.cpu.y = 90;
      game.cpu.vx = 0;
      game.cpu.vy = 0;
      game.cpuTarget = { x: 120, y: 90 };
      game.cpuTargetTime = 950;
      game.cpuStuckTimer = 0;
      game.pucks[0].x = 120;
      game.pucks[0].y = 200;
      game.pucks[0].vy = -1;
      game.pucks[0].vx = 0;

      // sidePreference=0 の config で影響を排除
      const config = createConfig({
        playStyle: createPlayStyle({ sidePreference: 0, aggressiveness: 0.5 }),
      });
      const result = cpuAi.updateWithBehavior(Math.random, game, config, 1000);
      expect(result).not.toBeNull();
      expect(result!.cpuStuckTimer).toBe(1000);
    });

    it('2秒以上スタック後に中央にリセットされる', () => {
      const game = entityFactory.createGameState(Math.random, 0);
      game.cpu.x = 120;
      game.cpu.y = 90;
      game.cpu.vx = 0;
      game.cpu.vy = 0;
      game.cpuTarget = { x: 120, y: 90 };
      game.cpuTargetTime = 3050;
      game.cpuStuckTimer = 1000;
      game.pucks[0].x = 120;
      game.pucks[0].y = 200;
      game.pucks[0].vy = -1;
      game.pucks[0].vx = 0;

      // sidePreference=0 の config で影響を排除
      const config = createConfig({
        playStyle: createPlayStyle({ sidePreference: 0, aggressiveness: 0.5 }),
      });
      const result = cpuAi.updateWithBehavior(Math.random, game, config, 3100);
      expect(result).not.toBeNull();
      if (result) {
        expect(result.cpu.x).toBe(W / 2);
        expect(result.cpu.y).toBe(80);
        expect(result.cpuStuckTimer).toBe(0);
      }
    });

    it('移動中はスタックタイマーがリセットされる', () => {
      const game = entityFactory.createGameState(Math.random, 0);
      game.cpu.x = 100;
      game.cpu.y = 80;
      game.cpu.vx = 0;
      game.cpu.vy = 0;
      game.cpuStuckTimer = 1000;
      game.pucks[0].x = 200;
      game.pucks[0].y = 200;
      game.pucks[0].vy = -5;
      game.pucks[0].vx = 0;

      const result = cpuAi.updateWithBehavior(Math.random, game, AI_BEHAVIOR_PRESETS.normal, 2000);
      expect(result).not.toBeNull();
      expect(result!.cpuStuckTimer).toBe(0);
    });
  });
});

// ── Phase S6-2: sidePreference テスト ──────────────

describe('sidePreference', () => {
  it('sidePreference > 0 でターゲット X が右にオフセットされる', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    game.pucks[0].y = 200;
    game.pucks[0].vy = -5;
    game.pucks[0].x = W / 2;
    game.pucks[0].vx = 0;

    const configRight = createConfig({
      playStyle: createPlayStyle({ sidePreference: 0.5 }),
    });
    const configCenter = createConfig({
      playStyle: createPlayStyle({ sidePreference: 0 }),
    });

    const targetRight = cpuAi.calculateTargetWithBehavior(Math.random, game, configRight, 0);
    const targetCenter = cpuAi.calculateTargetWithBehavior(Math.random, game, configCenter, 0);

    expect(targetRight.x).toBeGreaterThan(targetCenter.x);
  });

  it('sidePreference < 0 でターゲット X が左にオフセットされる', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    game.pucks[0].y = 200;
    game.pucks[0].vy = -5;
    game.pucks[0].x = W / 2;
    game.pucks[0].vx = 0;

    const configLeft = createConfig({
      playStyle: createPlayStyle({ sidePreference: -0.5 }),
    });
    const configCenter = createConfig({
      playStyle: createPlayStyle({ sidePreference: 0 }),
    });

    const targetLeft = cpuAi.calculateTargetWithBehavior(Math.random, game, configLeft, 0);
    const targetCenter = cpuAi.calculateTargetWithBehavior(Math.random, game, configCenter, 0);

    expect(targetLeft.x).toBeLessThan(targetCenter.x);
  });

  it('sidePreference = 0 ではオフセットなし', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    game.pucks[0].y = 200;
    game.pucks[0].vy = -5;
    game.pucks[0].x = W / 2;
    game.pucks[0].vx = 0;

    const config = createConfig({
      playStyle: createPlayStyle({ sidePreference: 0 }),
    });

    const target1 = cpuAi.calculateTargetWithBehavior(Math.random, game, config, 0);
    const target2 = cpuAi.calculateTargetWithBehavior(Math.random, game, config, 0);

    expect(target1.x).toBe(target2.x);
  });

  it('sidePreference のオフセットがフィールド外に出ない', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    game.pucks[0].y = 200;
    game.pucks[0].vy = -5;
    game.pucks[0].x = W - 30;
    game.pucks[0].vx = 0;

    const config = createConfig({
      playStyle: createPlayStyle({ sidePreference: 1.0 }),
    });

    const target = cpuAi.calculateTargetWithBehavior(Math.random, game, config, 0);

    expect(target.x).toBeLessThanOrEqual(W);
    expect(target.x).toBeGreaterThanOrEqual(0);
  });
});

// ── Phase S6-3c: deflectionBias テスト ──────────────

describe('deflectionBias', () => {
  it('deflectionBias > 0 でパックの反射方向が壁方向に偏る', () => {
    // 真上方向の法線 (0, -1) に正のバイアス → 壁方向（水平）に傾く
    const result = applyDeflectionBias(0, -1, 0.5);
    // 元の角度は -π/2（真上）、バイアスで水平方向に傾くので nx の絶対値が増加
    const originalAngle = Math.atan2(-1, 0);
    const biasedAngle = Math.atan2(result.ny, result.nx);
    expect(biasedAngle).toBeGreaterThan(originalAngle);
  });

  it('deflectionBias < 0 でパックの反射方向がゴール方向に偏る', () => {
    // 斜め方向の法線 (0.7, -0.7) に負のバイアス → ゴール方向（垂直）に傾く
    const originalAngle = Math.atan2(-0.7, 0.7);
    const result = applyDeflectionBias(0.7, -0.7, -0.5);
    const biasedAngle = Math.atan2(result.ny, result.nx);
    // 負のバイアスで角度がより垂直方向（小さい値）に傾く
    expect(biasedAngle).toBeLessThan(originalAngle);
  });

  it('deflectionBias = 0 では法線が変化しない', () => {
    const result = applyDeflectionBias(0, -1, 0);
    expect(result.nx).toBeCloseTo(0, 5);
    expect(result.ny).toBeCloseTo(-1, 5);
  });

  it.each([[1, 1], [-1, 1], [1, -1], [-1, -1]])('左右上下のどちらへ打っても、同じだけ壁かゴールへ寄る（%d, %d）', (sx, sy) => {
    const bounce = applyDeflectionBias(3 * sx, 4 * sy, 0.5);
    const straight = applyDeflectionBias(3 * sx, 4 * sy, -0.5);
    expect(Math.sign(bounce.nx)).toBe(sx);
    expect(Math.sign(bounce.ny)).toBe(sy);
    expect(Math.abs(bounce.nx)).toBeGreaterThan(3);
    expect(Math.abs(straight.nx)).toBeLessThan(3);
    // 速さは変わらない
    expect(Math.hypot(bounce.nx, bounce.ny)).toBeCloseTo(5);
    expect(Math.hypot(straight.nx, straight.ny)).toBeCloseTo(5);
  });

  it('直球はゴール方向を通り越さず、バウンスは真横や後ろへ回らない', () => {
    const straight = applyDeflectionBias(0.05, 1, -1);
    expect(straight.nx).toBeCloseTo(0);
    const alreadyWide = applyDeflectionBias(1, 0.1, 1);
    expect(alreadyWide.nx).toBeCloseTo(1);
    expect(alreadyWide.ny).toBeCloseTo(0.1);
  });

  it('自陣へ戻る向きには傾けない', () => {
    expect(aimShot(1, -4, { bias: -0.5, forwardY: 1 })).toEqual({ nx: 1, ny: -4 });
    expect(aimShot(1, -4, { bias: -0.5, forwardY: -1 }).nx).toBeLessThan(1);
    expect(aimShot(1, 4, undefined)).toEqual({ nx: 1, ny: 4 });
  });
});

describe('最も危険なパック', () => {
  const H = CONSTANTS.CANVAS.HEIGHT;
  const puck = (y: number, vy: number) => entityFactory.createPuck(300, y, 0, vy);

  it.each([
    ['1個なら、そのパック', [puck(900, 3)], 0],
    ['向かって来ないパックより、向かって来るパック', [puck(100, 3), puck(500, -2)], 1],
    ['早くゴールに着く方', [puck(200, -1), puck(400, -8)], 1],
    ['遠くの速いパックより、迎え撃つ範囲のパック', [puck(1100, -14), puck(300, -2)], 1],
    ['どれも向かって来なければ、ゴールに近い方', [puck(700, 3), puck(200, 1)], 1],
  ])('%sを選ぶ', (_label, pucks, index) => {
    expect(findMostDangerousPuck(pucks, H)).toBe(pucks[index]);
  });

  it('パックが無ければ何も選ばない', () => {
    expect(findMostDangerousPuck([], H)).toBeUndefined();
  });
});

// ── Phase S6-3b: defenseStyle テスト ──────────────

describe('defenseStyle', () => {
  // パックが相手陣地にある時（puck.vy >= 0 or puck.y >= H/2）のポジション制御
  const H = CONSTANTS.CANVAS.HEIGHT;

  it('center: パック相手陣地時にゴール中央付近に戻る', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    // パックが相手陣地（下半分）に移動中 → CPU にとっての相手陣地
    game.pucks[0].y = H * 0.75;
    game.pucks[0].vy = 3;
    game.pucks[0].x = 100;

    const config = createConfig({
      playStyle: createPlayStyle({ defenseStyle: 'center', aggressiveness: 0.5 }),
    });

    const target = cpuAi.calculateTargetWithBehavior(Math.random, game, config, 0);
    // center: X はフィールド中央付近
    expect(Math.abs(target.x - W / 2)).toBeLessThan(100);
  });

  it('aggressive: パック相手陣地時に中盤付近に留まる', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    game.pucks[0].y = H * 0.75;
    game.pucks[0].vy = 3;
    game.pucks[0].x = 100;

    const config = createConfig({
      playStyle: createPlayStyle({ defenseStyle: 'aggressive', aggressiveness: 0.5 }),
    });

    const target = cpuAi.calculateTargetWithBehavior(Math.random, game, config, 0);
    // aggressive: Y が center よりも前方（H/2 に近い）にいる
    expect(target.y).toBeGreaterThan(60);
  });

  it('パック自陣時は defenseStyle ではなく aggressiveness が優先（#6）', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    // パックが CPU 陣地（上半分）に向かっている
    game.pucks[0].y = 200;
    game.pucks[0].vy = -5;
    game.pucks[0].x = W / 2;

    const configCenter = createConfig({
      playStyle: createPlayStyle({ defenseStyle: 'center', aggressiveness: 0.7 }),
    });
    const configAggressive = createConfig({
      playStyle: createPlayStyle({ defenseStyle: 'aggressive', aggressiveness: 0.7 }),
    });

    const targetCenter = cpuAi.calculateTargetWithBehavior(Math.random, game, configCenter, 0);
    const targetAggressive = cpuAi.calculateTargetWithBehavior(Math.random, game, configAggressive, 0);

    // パック自陣時は aggressiveness が同じなので、defenseStyle の違いは影響しない
    expect(targetCenter.y).toBe(targetAggressive.y);
  });
});

describe('cpuAi.updateWithBehavior', () => {
  it('AiBehaviorConfig を渡して CPU を更新できる', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    game.pucks[0].y = 200;
    game.pucks[0].vy = -5;
    game.pucks[0].x = 200;

    const config = AI_BEHAVIOR_PRESETS.normal;
    const result = cpuAi.updateWithBehavior(Math.random, game, config, 1000);

    expect(result).not.toBeNull();
    expect(result?.cpu).toBeDefined();
  });

  it('ステージ 1-1 の設定で遅い CPU が返る', () => {
    // skipRate で更新が飛ばされない乱数
    const noSkip = () => 0.99;

    const game = entityFactory.createGameState(Math.random, 0);
    game.pucks[0].y = 200;
    game.pucks[0].vy = -5;
    game.pucks[0].x = 300;
    game.cpu.x = 100;
    game.cpu.y = 80;

    const balance = getStoryStageBalance('1-1');
    const result = cpuAi.updateWithBehavior(noSkip, game, balance.ai, 1000);

    expect(result).not.toBeNull();
    if (result) {
      // 速度が balance.ai.maxSpeed 以下
      const speed = Math.sqrt(result.cpu.vx ** 2 + result.cpu.vy ** 2);
      expect(speed).toBeLessThanOrEqual(balance.ai.maxSpeed + 0.01);
    }

  });

  it('スキップ率が高い設定では null を返すことがある', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    const highSkipConfig: AiBehaviorConfig = {
      ...AI_BEHAVIOR_PRESETS.easy,
      skipRate: 1.0, // 100% スキップ
    };

    const result = cpuAi.updateWithBehavior(Math.random, game, highSkipConfig, 1000);
    expect(result).toBeNull();
  });

  it('壁バウンス予測が有効な設定で予測が正確', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    // パックが壁に向かって斜めに進む
    game.pucks[0].x = 400;
    game.pucks[0].y = 300;
    game.pucks[0].vx = 5;
    game.pucks[0].vy = -8;

    const withBounce: AiBehaviorConfig = {
      ...AI_BEHAVIOR_PRESETS.hard,
      wallBounce: true,
      predictionFactor: 12,
    };
    const withoutBounce: AiBehaviorConfig = {
      ...AI_BEHAVIOR_PRESETS.hard,
      wallBounce: false,
      predictionFactor: 12,
    };

    const targetWithBounce = cpuAi.calculateTargetWithBehavior(
      Math.random, game, withBounce, 1000
    );
    const _targetWithoutBounce = cpuAi.calculateTargetWithBehavior(
      Math.random, game, withoutBounce, 1000
    );

    // 壁バウンス予測ありの方がフィールド内に収まる
    expect(targetWithBounce.x).toBeGreaterThanOrEqual(20);
    expect(targetWithBounce.x).toBeLessThanOrEqual(W - 20);
  });

  it('centerWeight が高い設定ではターゲットが中央に寄る', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    game.pucks[0].x = 50;
    game.pucks[0].y = 300;
    game.pucks[0].vy = -3;
    game.pucks[0].vx = 0;

    const highCenter: AiBehaviorConfig = {
      ...AI_BEHAVIOR_PRESETS.easy,
      centerWeight: 0.9,
      wobble: 0,
    };
    const lowCenter: AiBehaviorConfig = {
      ...AI_BEHAVIOR_PRESETS.normal,
      centerWeight: 0,
    };

    const targetHigh = cpuAi.calculateTargetWithBehavior(Math.random, game, highCenter, 1000);
    const targetLow = cpuAi.calculateTargetWithBehavior(Math.random, game, lowCenter, 1000);

    // 高 centerWeight はターゲットが中央寄り
    const distFromCenterHigh = Math.abs(targetHigh.x - W / 2);
    const distFromCenterLow = Math.abs(targetLow.x - W / 2);
    expect(distFromCenterHigh).toBeLessThan(distFromCenterLow);
  });
});

describe('難易度・ステージごとの AI', () => {
  it('各難易度の AI が正常に動作する', () => {
    const difficulties: Difficulty[] = ['easy', 'normal', 'hard'];

    for (const diff of difficulties) {
      const game = entityFactory.createGameState(Math.random, 0);
      game.pucks[0].y = 200;
      game.pucks[0].vy = -5;

      const target = cpuAi.calculateTargetWithBehavior(Math.random, game, AI_BEHAVIOR_PRESETS[diff], 1000);
      expect(target).toBeDefined();
      expect(target.x).toBeDefined();
      expect(target.y).toBeDefined();
    }
  });

  it('CPU の移動速度が遅い', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    game.pucks[0].y = 200;
    game.pucks[0].vy = -5;
    game.pucks[0].x = 300;
    game.cpu.x = 100;
    game.cpu.y = 80;

    const balance = getStoryStageBalance('1-1');
    const result = cpuAi.updateWithBehavior(Math.random, game, balance.ai, 1000);

    if (result) {
      const speed = Math.sqrt(result.cpu.vx ** 2 + result.cpu.vy ** 2);
      expect(speed).toBeLessThanOrEqual(balance.ai.maxSpeed + 0.01);
    }
  });

  it('カスタム定数でゲームループが動作する', () => {
    const consts = createStageConstants('1-1');
    const game = entityFactory.createGameState(Math.random, 0);
    game.pucks[0].y = 200;
    game.pucks[0].vy = -5;

    const balance = getStoryStageBalance('1-1');
    const result = cpuAi.updateWithBehavior(Math.random, game, balance.ai, 1000, consts);
    expect(result).toBeDefined();
  });

  it('CPU が壁バウンス予測を使用する', () => {
    const game = entityFactory.createGameState(Math.random, 0);
    game.pucks[0].x = 400;
    game.pucks[0].y = 300;
    game.pucks[0].vx = 5;
    game.pucks[0].vy = -8;

    const balance = getStoryStageBalance('1-3');
    const target = cpuAi.calculateTargetWithBehavior(Math.random, game, balance.ai, 1000);

    // 壁バウンス予測でフィールド内に収まる
    expect(target.x).toBeGreaterThanOrEqual(20);
    expect(target.x).toBeLessThanOrEqual(CONSTANTS.CANVAS.WIDTH - 20);
  });
});

describe('背後に入り込んだパック', () => {
  const { WIDTH: W, HEIGHT: H } = CONSTANTS.CANVAS;
  const REACH = CONSTANTS.SIZES.MALLET + CONSTANTS.SIZES.PUCK;
  const hard = AI_BEHAVIOR_PRESETS.hard;
  const stateWith = (cpu: { x: number; y: number }, puck: { x: number; y: number; vx: number; vy: number }) => {
    const game = entityFactory.createGameState(() => 0.5, 0);
    Object.assign(game.cpu, cpu);
    game.pucks = [entityFactory.createPuck(puck.x, puck.y, puck.vx, puck.vy)];
    return game;
  };

  it('前へ押さず、パックの横からゴール側へ戻る位置を目標にする', () => {
    const game = stateWith({ x: 320, y: 300 }, { x: 300, y: 200, vx: 0, vy: -2 });
    const target = cpuAi.calculateTargetWithBehavior(() => 0.5, game, hard, 0);
    expect(target.y).toBeLessThan(200 - REACH);
    expect(target.x - 300).toBeGreaterThan(REACH);
  });

  it('壁との間に入れないときは、反対側から回り込む', () => {
    const game = stateWith({ x: W - 60, y: 300 }, { x: W - 80, y: 200, vx: 0, vy: -2 });
    expect(cpuAi.calculateTargetWithBehavior(() => 0.5, game, hard, 0).x).toBeLessThan(W - 80 - REACH);
  });

  it.each([-8, -4, 0, 4, 8].map(offset => [offset]))('横のずれが %ipx でも、背後のパックを自分のゴールへ押さない', offset => {
    let game = stateWith({ x: W / 2 + offset, y: 300 }, { x: W / 2, y: 300 - REACH - 2, vx: 0, vy: 0 });
    for (let frame = 1; frame <= 120 && game.cpu.y >= game.pucks[0].y; frame++) {
      game = { ...game, ...cpuAi.updateWithBehavior(() => 0.5, game, hard, frame * 16) };
      const [puck] = game.pucks;
      const isTouching = Math.hypot(game.cpu.x - puck.x, game.cpu.y - puck.y) < REACH;
      expect(isTouching && game.cpu.vy < 0 && puck.y < game.cpu.y).toBe(false);
    }
    // 回り込んで、パックよりゴール側に立っている
    expect(game.cpu.y).toBeLessThan(game.pucks[0].y);
  });

  it('奥の隅にあるパックは、追い詰めずに間を空けて待つ', () => {
    const game = stateWith({ x: 130, y: 90 }, { x: 60, y: 45, vx: 3, vy: -1 });
    const target = cpuAi.calculateTargetWithBehavior(() => 0.5, game, hard, 0);
    expect(target.x - 60).toBeGreaterThan(REACH + 50);
    expect(target.y).toBeGreaterThan(45);
  });

  it('前にいるパックには、これまで通り正面で構える', () => {
    const game = stateWith({ x: W / 2, y: 150 }, { x: 200, y: H / 2 - 50, vx: 0, vy: -5 });
    expect(cpuAi.calculateTargetWithBehavior(() => 0.5, game, { ...hard, playStyle: undefined }, 0).x).toBeCloseTo(200);
  });
});
