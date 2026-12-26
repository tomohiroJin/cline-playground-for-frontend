/**
 * KEYS & ARMS — 周ごとに変わる要素のテスト
 */
import { createTestEngine } from '../helpers/test-engine';
import type { PrairieEnemy } from '../../domain/types/stage';

/** 指定した周の洞窟を始める */
function openCave(loop: number) {
  const engine = createTestEngine();
  engine.startGame();
  engine.game.loop = loop;
  engine.nav.cave();
  return engine;
}

describe('洞窟の鍵の部屋', () => {
  it.each([
    [1, 4],
    [2, 9],
    [3, 5],
  ])('%d周目は、コウモリの鍵が部屋 %d にある', (loop, room) => {
    const engine = openCave(loop);
    engine.game.cav.pos = room;
    engine.pressKeyAndTick('z');
    expect(engine.game.cav.keys).toEqual([false, true, false]);
  });

  it('2周目は、檻の放電が部屋 5 で起き、元の部屋 9 では起きない', () => {
    const engine = openCave(2);
    const { cav } = engine.game;
    cav.trapOn = true;
    cav.pos = 9;
    engine.gameTick();
    expect(engine.game.hp).toBe(3);
    cav.pos = 5;
    engine.gameTick();
    expect(engine.game.hp).toBe(2);
  });

  it('2周目は、部屋 5 で押し続けると檻が開き、部屋 4 の連打でミミックが開く', () => {
    const engine = openCave(2);
    const { cav } = engine.game;
    cav.pos = 5;
    cav.cageProgress = cav.cageMax - 1;
    engine.pressKeyAndTick('z');
    expect(cav.keys[0]).toBe(true);

    Object.assign(cav, { pos: 4, carrying: false, actAnim: 0, pryCount: 4 });
    engine.pressKeyAndTick('z');
    expect(cav.keys[2]).toBe(true);
  });
});

describe('4周目からの鎧の敵', () => {
  const armoredFoe = (): PrairieEnemy => ({
    lane: 0, step: 0, type: 'armor', beh: 'normal', dead: false, wait: 0,
    shiftDir: 1, shifted: false, dashReady: false, dashFlash: 0, spawnT: 0,
  });

  function openPrairie(foes: PrairieEnemy[]) {
    const engine = createTestEngine();
    engine.startGame();
    engine.game.loop = 4;
    engine.nav.prairie();
    engine.game.grs.ens = foes;
    return engine;
  }

  it('1撃目は鎧が割れて1歩下がり、コンボは切れない。2撃目で倒れる', () => {
    const engine = openPrairie([armoredFoe()]);
    const { grs } = engine.game;
    grs.combo = 2;

    engine.pressKeyAndTick('ArrowUp');
    expect(grs.ens[0]).toMatchObject({ type: 'slime', step: 1, dead: false });
    expect(grs).toMatchObject({ kills: 0, combo: 2 });

    grs.ens[0].step = 0;
    engine.advanceTicks(3);
    engine.pressKeyAndTick('ArrowUp');
    expect(grs).toMatchObject({ kills: 1, combo: 3 });
  });

  it('スウィープなら、鎧ごと1撃で倒す', () => {
    const engine = openPrairie([armoredFoe()]);
    engine.game.grs.sweepReady = true;
    engine.pressKeyAndTick('ArrowDown');
    expect(engine.game.grs.kills).toBe(1);
  });

  it('ガードなら、鎧ごと1撃で倒す', () => {
    const engine = openPrairie([armoredFoe()]);
    engine.pressKeyAndTick('ArrowLeft');
    expect(engine.game.grs.kills).toBe(1);
  });

  /** 決まった乱数で、出てくる敵の種類を集める */
  const spawnedTypes = (loop: number, random: number): Set<string> => {
    const spy = jest.spyOn(Math, 'random').mockReturnValue(random);
    const engine = createTestEngine();
    engine.startGame();
    Object.assign(engine.game, { loop, hp: 99, maxHp: 99 });
    engine.nav.prairie();
    const types = new Set<string>();
    for (let i = 0; i < 300; i++) {
      engine.gameTick();
      engine.game.grs.ens.forEach(e => types.add(e.type));
    }
    spy.mockRestore();
    return types;
  };

  it('4周目には出て、同じ乱数でも3周目には出ない', () => {
    expect(spawnedTypes(3, 0.35)).toEqual(new Set(['slime']));
    expect(spawnedTypes(4, 0.35)).toEqual(new Set(['armor']));
  });
});

describe('新しい要素の予告', () => {
  /** 周をクリアして次の周の切替画面を開く */
  const openNext = (loop: number) => {
    const engine = createTestEngine();
    engine.game.state = 'trueEnd';
    engine.game.teT = 651;
    engine.game.loop = loop - 1;
    engine.pressKeyAndTick('z');
    return engine.game.transition.tip;
  };

  it('2周目に鍵の移動を、4周目に鎧の敵を予告する', () => {
    expect(openNext(2)).toContain('KEYS HAVE MOVED');
    expect(openNext(4)).toContain('ARMOR');
    expect(openNext(5)).toBe('');
  });
});
