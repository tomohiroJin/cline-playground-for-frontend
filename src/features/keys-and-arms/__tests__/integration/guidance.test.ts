/**
 * KEYS & ARMS — 案内文と、ステージの要点のテスト
 */
import { createTestEngine } from '../helpers/test-engine';
import type { TestEngine } from '../helpers/test-engine';
import { TIP_HOLD } from '../../domain/constants';

/** 切替の幕が閉じきり、要点を出して待つところまで進める */
function advanceToHold(engine: TestEngine): void {
  while (engine.game.transition.t > 29) engine.gameTick();
}

describe('開始・再挑戦の案内', () => {
  it('タイトルの開始の案内が、キーでも画面のボタンでも通じる', () => {
    const engine = createTestEngine();
    expect(engine.drawTexts()).toContain('PRESS Z/ACT TO START');
  });

  it('ゲームオーバーの再挑戦の案内が、キーでも画面のボタンでも通じる', () => {
    const engine = createTestEngine();
    engine.game.state = 'over';
    engine.game.blink = 100;
    expect(engine.drawTexts()).toContain('PRESS Z/ACT TO RETRY');
  });

  it('エンディングと真エンドの続きの案内が、キーでも画面のボタンでも通じる', () => {
    const engine = createTestEngine();
    engine.game.state = 'ending1';
    engine.game.e1T = 461;
    expect(engine.drawTexts()).toContain('PRESS Z/ACT TO CONTINUE');
    engine.game.state = 'trueEnd';
    engine.game.teT = 655;
    expect(engine.drawTexts()).toContain('Z/ACT: CONTINUE    ESC/RST: TITLE');
  });
});

describe('ステージの要点', () => {
  it('初めてのステージの前で止まり、要点を1行出す', () => {
    const engine = createTestEngine();
    engine.pressKeyAndTick('z');
    advanceToHold(engine);
    engine.advanceTicks(TIP_HOLD - 5);

    expect(engine.game.state).toBe('title');
    expect(engine.drawTexts()).toContain('STAY OUT OF ROOMS THAT SHOW "!"');

    engine.advanceUntilScreen('cave', 60);
  });

  it('Z/ACT で待たずに進める', () => {
    const engine = createTestEngine();
    engine.pressKeyAndTick('z');
    advanceToHold(engine);
    engine.advanceTicks(3);
    engine.pressKeyAndTick('z');
    engine.advanceTicks(3);

    expect(engine.game.state).toBe('cave');
  });

  it('同じ要点は、2回目からは出さず、待たない', () => {
    const engine = createTestEngine();
    engine.startGame();
    engine.game.state = 'title';
    engine.pressKeyAndTick('z');

    expect(engine.game.transition.tip).toBe('');
    engine.advanceTicks(56);
    expect(engine.game.transition.t).toBe(0);
  });

  it('要点を出している間は、一時停止で待ち時間も止まる', () => {
    const engine = createTestEngine();
    engine.startGame();
    engine.game.cav.won = true;
    engine.game.cav.wonT = 119;
    engine.gameTick();
    advanceToHold(engine);
    engine.pressKeyAndTick('p');
    engine.advanceTicks(TIP_HOLD * 2);
    expect(engine.game.state).toBe('cave');

    engine.pressKeyAndTick('p');
    engine.advanceUntilScreen('grass', TIP_HOLD + 60);
  });

  it('要点を出している間にタイトルへ戻ったら、次のステージは始まらない', () => {
    const engine = createTestEngine();
    engine.startGame();
    engine.game.cav.won = true;
    engine.game.cav.wonT = 119;
    engine.gameTick();
    advanceToHold(engine);
    engine.pressKeyAndTick('Escape');
    engine.pressKeyAndTick('z');
    engine.advanceTicks(TIP_HOLD * 2);

    expect(engine.game.state).toBe('title');
  });
});
