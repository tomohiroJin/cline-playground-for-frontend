/**
 * KEYS & ARMS — ゲームオーバー・エンディング画面の入力テスト
 *
 * 描画（render）を一度も呼ばずに確かめる。描画側で入力を読むと、
 * 更新が走ったフレームの押下が消えて取りこぼすため。
 */
import { createTestEngine } from '../helpers/test-engine';

describe('ゲームオーバー画面', () => {
  /** 案内「PRESS Z TO RETRY」が出ているゲームオーバー画面 */
  const openOver = (blink = 100) => {
    const engine = createTestEngine();
    engine.game.state = 'over';
    engine.game.blink = blink;
    return engine;
  };

  it.each(['z', ' ', 'Enter'])('「%s」を押したティックで、最初からやり直すこと', (key) => {
    const engine = openOver();
    engine.game.loop = 3;

    engine.pressKeyAndTick(key);

    expect(engine.game.transition.txt).toBe('CAVE');
    expect(engine.game.loop).toBe(1);
  });

  it('案内が出る前の Z では始まらないこと', () => {
    const engine = openOver(10);

    engine.pressKeyAndTick('z');

    expect(engine.game.transition.t).toBe(0);
  });

  it('倒れた直後は案内が出ておらず、連打していた Z でやり直しにならないこと', () => {
    const engine = createTestEngine();
    engine.game.blink = 500; // タイトル画面で進んだ値が残っている
    engine.startGame();
    engine.game.blink = 500;
    engine.game.hp = 1;

    engine.hurt();
    expect(engine.game.state).toBe('over');
    engine.game.hitStop = 0;
    engine.pressKeyAndTick('z');

    expect(engine.game.transition.t).toBe(0);
  });
});

describe('エンディング画面（ループ1クリア）', () => {
  it('案内が出た後の Z で、次のループへ1回だけ進むこと', () => {
    const engine = createTestEngine();
    engine.game.state = 'ending1';
    engine.game.e1T = 421;
    engine.game.hp = 1;

    engine.pressKeyAndTick('z');
    engine.pressKeyAndTick('z');

    expect(engine.game.transition.txt).toBe('LOOP 2');
    expect(engine.game.loop).toBe(2);
    expect(engine.game.hp).toBe(2);
  });

  it('案内が出る前の Z では進まないこと', () => {
    const engine = createTestEngine();
    engine.game.state = 'ending1';
    engine.game.e1T = 420;

    engine.pressKeyAndTick('z');

    expect(engine.game.loop).toBe(1);
  });
});

describe('トゥルーエンド画面', () => {
  const openTrueEnd = (teT: number) => {
    const engine = createTestEngine();
    engine.game.state = 'trueEnd';
    engine.game.loop = 3;
    engine.game.teT = teT;
    return engine;
  };

  it('案内が出た後の Z で、次のループへ進むこと', () => {
    const engine = openTrueEnd(651);

    engine.pressKeyAndTick('z');

    expect(engine.game.loop).toBe(4);
    expect(engine.game.transition.t).toBeGreaterThan(0);
  });

  it('案内が出た後の ESC で、ハイスコアを保存してタイトルへ戻ること', () => {
    const engine = openTrueEnd(651);
    engine.game.score = 1234;

    engine.pressKeyAndTick('Escape');

    expect(engine.game.state).toBe('title');
    expect(engine.storage.getHighScore()).toBe(1234);
  });

  it('案内が出る前は Z も ESC も効かないこと', () => {
    const engine = openTrueEnd(650);

    engine.pressKeyAndTick('z');
    engine.pressKeyAndTick('Escape');

    expect(engine.game.state).toBe('trueEnd');
    expect(engine.game.loop).toBe(3);
  });
});
