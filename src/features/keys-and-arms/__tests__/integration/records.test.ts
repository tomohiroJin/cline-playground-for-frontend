/**
 * KEYS & ARMS — 記録の更新と表示のテスト
 */
import { createTestEngine } from '../helpers/test-engine';
import type { TestEngine } from '../helpers/test-engine';

/** 最後の宝石を置いて城をクリアする */
function clearCastle(engine: TestEngine): void {
  engine.nav.boss();
  Object.assign(engine.game.bos, { peds: [0, 1, 1, 1, 1, 1], pos: 1, hasGem: true });
  engine.pressKeyAndTick('z');
}

describe('記録の更新', () => {
  it('始めた時点で1周目、次の周へ進んだ時点でその周が、最高到達周になる', () => {
    const engine = createTestEngine();
    engine.startGame();
    expect(engine.storage.getRecords().bestLoop).toBe(1);

    engine.game.state = 'ending1';
    engine.game.e1T = 421;
    engine.pressKeyAndTick('z');
    expect(engine.storage.getRecords().bestLoop).toBe(2);
  });

  it('3周目の城をクリアした時点で、真エンド到達が残る', () => {
    const engine = createTestEngine();
    engine.startGame();
    clearCastle(engine);
    expect(engine.storage.getRecords().trueEnd).toBe(false);

    engine.game.loop = 3;
    clearCastle(engine);
    expect(engine.storage.getRecords().trueEnd).toBe(true);
  });

  it('ノーダメージでクリアした周だけを数える', () => {
    const engine = createTestEngine();
    engine.startGame();
    clearCastle(engine);
    engine.hurt();
    clearCastle(engine);
    expect(engine.storage.getRecords().noDamageLoops).toBe(1);
  });

  it('クリアと同じ拍に腕が届いても、傷つかない', () => {
    const engine = createTestEngine();
    engine.startGame();
    engine.nav.boss();
    const { game } = engine;
    Object.assign(game.bos, { peds: [0, 1, 1, 1, 1, 1], pos: 1, hasGem: true });
    game.bos.armResting[0] = false;
    game.bos.armStage[0] = 5;
    game.bos.armBeat[0] = 99;
    game.beatCtr = 99;

    engine.pressKeyAndTick('z');

    expect(game.bos.won).toBe(true);
    expect(game.hp).toBe(3);
    expect(game.noDmg).toBe(true);
  });

  it('草原で伸ばしたコンボの最大が残る', () => {
    const engine = createTestEngine();
    engine.startGame();
    engine.nav.prairie();
    for (let i = 0; i < 3; i++) {
      engine.game.grs.ens = [{
        lane: 0, step: 0, type: 'slime', beh: 'normal', dead: false, wait: 0,
        shiftDir: 1, shifted: false, dashReady: false, dashFlash: 0, spawnT: 0,
      }];
      engine.pressKeyAndTick('ArrowUp');
      engine.advanceTicks(3);
    }
    expect(engine.storage.getRecords().maxCombo).toBe(3);
  });
});

describe('記録の表示', () => {
  it('保存した最高到達周と真エンドの有無が、タイトルに出る', () => {
    const engine = createTestEngine({
      initialRecords: { bestLoop: 4, trueEnd: true, noDamageLoops: 2, maxCombo: 11 },
    });
    const texts = engine.drawTexts();
    expect(texts).toContain('BEST LOOP 4   TRUE END: YES');
    expect(texts).toContain('NO DAMAGE LOOPS 2   MAX COMBO 11');
  });

  it('ハイスコアだけがある人には、まだ分からない記録を - で出す', () => {
    const engine = createTestEngine({ initialHighScore: 500 });
    expect(engine.drawTexts()).toContain('BEST LOOP -   TRUE END: NO');
  });

  it('一度も遊んでいなければ、記録の行を出さない', () => {
    expect(createTestEngine().drawTexts().join()).not.toContain('BEST LOOP');
  });

  it('ノーダメージが続いている間だけ、NO DAMAGE を濃く出す', () => {
    const engine = createTestEngine();
    engine.startGame();
    const isLit = () => engine.drawTextStyles().find(({ text }) => text === 'NO DAMAGE')?.style === '#1a2810';
    expect(isLit()).toBe(true);
    engine.hurt();
    expect(isLit()).toBe(false);
  });

  it('ゲームオーバー画面に、合計と一致するステージ別の内訳が出る', () => {
    const engine = createTestEngine();
    engine.startGame();
    engine.game.cav.pos = 4;
    engine.pressKeyAndTick('z'); // コウモリの鍵 +300
    clearCastle(engine); // 宝石 500 + クリア 5000 + ノーダメージ 10000
    engine.game.state = 'over';
    engine.game.blink = 100;

    const texts = engine.drawTexts();
    expect(engine.game.stageScores).toEqual({ cave: 300, grass: 0, boss: 15500 });
    expect(engine.game.score).toBe(15800);
    expect(texts).toEqual(expect.arrayContaining(['CAVE', '300', 'PRAIRIE', '0', 'CASTLE', '15500']));
  });

  it('やり直すと、内訳は 0 に戻る', () => {
    const engine = createTestEngine();
    engine.game.stageScores.cave = 300;
    engine.startGame();
    expect(engine.game.stageScores).toEqual({ cave: 0, grass: 0, boss: 0 });
  });
});
