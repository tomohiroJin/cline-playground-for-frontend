/**
 * KEYS & ARMS — 草原ステージ統合テスト
 *
 * TestEngine を使用し、草原ステージの状態遷移を検証する。
 */
import { aimPrairie, mashPrairie, runBots } from '../helpers/bots';
import { createTestEngine } from '../helpers/test-engine';
import type { PrairieState } from '../../domain/types/stage';
import { GH, ON } from '../../presentation/canvas/palette';

describe('草原ステージ統合テスト', () => {
  /** 草原ステージまで進行するヘルパー */
  function startPrairie() {
    const engine = createTestEngine();
    engine.startGame();
    // 洞窟を直接クリアして草原に遷移
    engine.game.cav.keysPlaced = 3;
    engine.game.cav.won = true;
    engine.game.state = 'grass';
    engine.nav.prairie();
    return engine;
  }

  it('草原ステージが初期化される', () => {
    // Arrange & Act
    const engine = startPrairie();

    // Assert
    expect(engine.game.state).toBe('grass');
    expect(engine.game.grs.kills).toBe(0);
    expect(engine.game.grs.goal).toBeGreaterThan(0);
    expect(engine.game.grs.combo).toBe(0);
  });

  it('草原ステージで敵リストが初期化される', () => {
    // Arrange & Act
    const engine = startPrairie();

    // Assert
    expect(engine.game.grs.ens).toBeDefined();
    expect(Array.isArray(engine.game.grs.ens)).toBe(true);
  });

  it('草原ステージのキル目標はループに応じて設定される', () => {
    // Arrange & Act
    const engine = startPrairie();

    // Assert — ループ1のデフォルト目標は14
    expect(engine.game.grs.goal).toBe(14);
  });

  it('草原ステージでティックが正常に進行する', () => {
    // Arrange
    const engine = startPrairie();
    const tickBefore = engine.game.tick;

    // Act
    engine.advanceTicks(50);

    // Assert
    expect(engine.game.tick).toBe(tickBefore + 50);
    expect(engine.game.state).toBe('grass');
  });

  it('草原ステージでシールド獲得の閾値が設定される', () => {
    // Arrange & Act
    const engine = startPrairie();

    // Assert
    expect(engine.game.grs.nextShieldAt).toBe(5);
  });
});

describe('草原の表示', () => {
  function drawPrairie(state: Partial<PrairieState>) {
    const engine = createTestEngine();
    engine.startGame();
    engine.nav.prairie();
    Object.assign(engine.game.grs, state);
    return engine.drawTextStyles();
  }

  it('コンボの数と、スウィープの案内が重ならない', () => {
    const texts = drawPrairie({ combo: 4, sweepReady: true });
    const hit = texts.find(t => t.text === '4 HIT!')!;
    const sweep = texts.find(t => t.text.includes('SWEEP'))!;
    const isApart =
      hit.left + hit.width < sweep.left || sweep.left + sweep.width < hit.left ||
      hit.top + hit.size < sweep.top || sweep.top + sweep.size < hit.top;
    expect(isApart).toBe(true);
  });

  it('よろけている間は、攻撃の方向の印が消える', () => {
    const upMark = (stagger: number) => drawPrairie({ stagger }).find(t => t.text === '↑')!.style;
    expect(upMark(0)).toBe(ON);
    expect(upMark(5)).toBe(GH);
  });
});

describe('草原の空振りの隙', () => {
  /** 指定した周の草原を始め、上の列の手前に敵を1体置く。拍は当分来ない */
  function startWithEnemy(loop: number, step = 0) {
    const engine = createTestEngine();
    engine.startGame();
    engine.game.loop = loop;
    engine.nav.prairie();
    engine.game.beatCtr = -99;
    engine.game.grs.ens = [{
      lane: 0, step, type: 'slime', beh: 'normal', dead: false, wait: 0, shiftDir: 1,
      shifted: false, dashReady: false, dashFlash: 0, spawnT: 0,
    }];
    return engine;
  }

  /** 空振りしてから、毎ティック打ち続けて次の攻撃が当たるまでのティック数 */
  function ticksUntilHit(loop: number) {
    const engine = startWithEnemy(loop);
    engine.pressKeyAndTick('ArrowDown');
    let ticks = 0;
    while (engine.game.grs.kills === 0 && ticks < 60) {
      engine.pressKeyAndTick('ArrowUp');
      ticks++;
    }
    return ticks;
  }

  it('空振りすると、次の攻撃まで半拍待つ。1周目は短い', () => {
    expect(ticksUntilHit(3)).toBe(10); // 1拍20ティック
    expect(ticksUntilHit(1)).toBe(9); // 1拍34ティックの4分の1
  });

  it('当てたときは、今までどおりすぐ次を打てる', () => {
    const engine = startWithEnemy(3);
    engine.pressKeyAndTick('ArrowUp');
    engine.game.grs.ens = startWithEnemy(3).game.grs.ens;
    engine.gameTick();
    engine.pressKeyAndTick('ArrowUp');
    expect(engine.game.grs.kills).toBe(2);
  });

  it('隙の間も、ガードは使える', () => {
    const engine = startWithEnemy(3);
    engine.pressKeyAndTick('ArrowDown');
    engine.advanceTicks(2);
    engine.pressKeyAndTick('ArrowLeft');
    expect(engine.game.grs).toMatchObject({ kills: 1, guards: 2 });
  });

  it('誰にも当たらないスウィープも、空振りになる', () => {
    const engine = startWithEnemy(3, 3);
    engine.game.grs.sweepReady = true;
    engine.pressKeyAndTick('ArrowUp');
    expect(engine.game.grs.stagger).toBeGreaterThan(0);
  });

  it('3周目は、見ずに連打すると2回以上傷つき、狙えば無傷で抜けられる', () => {
    const mash = runBots(10, { stage: 'prairie', loop: 3, policy: mashPrairie, interval: 6 });
    expect(mash.filter(r => r.hurts >= 2).length).toBeGreaterThanOrEqual(8);
    const aim = runBots(10, { stage: 'prairie', loop: 3, policy: aimPrairie, interval: 6 });
    expect(aim.every(r => r.won && r.hurts === 0)).toBe(true);
  });
});
