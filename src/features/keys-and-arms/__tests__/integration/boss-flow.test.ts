/**
 * KEYS & ARMS — ボスステージ統合テスト
 *
 * TestEngine を使用し、ボスステージの状態遷移を検証する。
 */
import { createTestEngine } from '../helpers/test-engine';
import { defendCastle, runBots, rushCastle } from '../helpers/bots';

describe('ボスステージ統合テスト', () => {
  /** ボスステージまで進行するヘルパー */
  function startBoss() {
    const engine = createTestEngine();
    engine.startGame();
    // ボスステージに直接遷移
    engine.game.state = 'boss';
    engine.nav.boss();
    return engine;
  }

  it('ボスステージが初期化される', () => {
    // Arrange & Act
    const engine = startBoss();

    // Assert
    expect(engine.game.state).toBe('boss');
    expect(engine.game.bos.peds).toHaveLength(6);
    expect(engine.game.bos.armStage).toHaveLength(6);
    expect(engine.game.bos.won).toBe(false);
  });

  it('ボスステージの台座は全て空で初期化される', () => {
    // Arrange & Act
    const engine = startBoss();

    // Assert
    expect(engine.game.bos.peds.every((p: number) => p === 0)).toBe(true);
  });

  it('ボスステージのシールド数はearnedShieldsに基づく', () => {
    // Arrange
    const engine = createTestEngine();
    engine.startGame();
    engine.game.earnedShields = 2;
    engine.game.state = 'boss';
    engine.nav.boss();

    // Assert — difficulty.bossShields(2) = min(5, 1 + 2) = 3
    expect(engine.game.bos.shields).toBe(3);
  });

  it('ボスステージでティックが正常に進行する', () => {
    // Arrange
    const engine = startBoss();
    const tickBefore = engine.game.tick;

    // Act
    engine.advanceTicks(50);

    // Assert
    expect(engine.game.tick).toBe(tickBefore + 50);
    expect(engine.game.state).toBe('boss');
  });

  it('ボスステージの腕は休止状態で初期化される', () => {
    // Arrange & Act
    const engine = startBoss();

    // Assert
    expect(engine.game.bos.armResting.every((r: boolean) => r === true)).toBe(true);
  });
});

describe('宝石を置いたときに動く腕', () => {
  /** 指定した周の城を、全ての腕が当分休んでいる状態で始める */
  function startCastle(loop: number) {
    const engine = createTestEngine();
    engine.startGame();
    engine.game.loop = loop;
    engine.nav.boss();
    engine.game.bos.armRestT.fill(99);
    return engine;
  }

  /** 宝石を持って台座（1〜6）に立ち、置く */
  function place(engine: ReturnType<typeof createTestEngine>, pos: number) {
    Object.assign(engine.game.bos, { pos, hasGem: true });
    engine.pressKeyAndTick('z');
  }

  const reachingArms = (engine: ReturnType<typeof createTestEngine>) =>
    engine.game.bos.armStage.flatMap((stage, i) => (stage === 3 ? [i + 1] : []));

  it('2周目から、2個目を置くと、先に置いた宝石へ腕が反撃の届く所まで伸びる', () => {
    const engine = startCastle(2);
    place(engine, 1);
    expect(reachingArms(engine)).toEqual([]);
    place(engine, 6);
    expect(reachingArms(engine)).toEqual([1]);

    engine.game.bos.pos = 1;
    engine.pressKeyAndTick('ArrowDown');
    expect(reachingArms(engine)).toEqual([]);
    expect(engine.game.bos.peds[0]).toBe(1);
  });

  it('1周目は、4個目を置いたときだけ伸びる', () => {
    const engine = startCastle(1);
    const arms = [1, 2, 3, 4, 5].map(pos => {
      place(engine, pos);
      return reachingArms(engine).length;
    });
    expect(arms).toEqual([0, 0, 0, 1, 1]);
  });

  it('盗まれて置き直しても、同じ個数では2度伸びない', () => {
    const engine = startCastle(2);
    place(engine, 1);
    place(engine, 2);
    const { bos } = engine.game;
    bos.armStage.fill(0);
    bos.armResting.fill(true);
    bos.armRestT.fill(99);
    bos.peds[0] = 0;
    place(engine, 1);
    expect(reachingArms(engine)).toEqual([]);
  });

  it('3周目で、守らずに速く置くだけだと盗まれ、守れば勝てる', () => {
    const rush = runBots(10, { stage: 'boss', loop: 3, policy: rushCastle, interval: 6 });
    expect(rush.filter(r => r.steals > 0).length).toBeGreaterThanOrEqual(8);
    const defend = runBots(10, { stage: 'boss', loop: 3, policy: defendCastle, interval: 6 });
    expect(defend.filter(r => r.won && r.defends > 0).length).toBeGreaterThanOrEqual(8);
  });

  it('ゆっくり打っても、守れば3周目に勝てる', () => {
    const slow = runBots(10, { stage: 'boss', loop: 3, policy: defendCastle, interval: 12 });
    expect(slow.filter(r => r.won).length).toBeGreaterThanOrEqual(9);
  });
});
