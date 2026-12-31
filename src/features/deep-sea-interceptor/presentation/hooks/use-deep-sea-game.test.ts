// ============================================================================
// Deep Sea Interceptor - メインゲームフックのテスト
// ============================================================================

import { act, renderHook } from '@testing-library/react';
import { useDeepSeaGame } from './use-deep-sea-game';
import { loadAchievements } from '../../infrastructure/achievement-storage';
import { CONFIG, CURRENT_FORCE, ENEMY_CONFIG, FRAME_MS, WEAPON_COOLDOWN } from '../../domain/constants';
import { entityFactory } from '../../domain/entity-factory';
import { TEST_MODE_SEQUENCE } from '../../domain/test-mode';

type Hook = { current: ReturnType<typeof useDeepSeaGame> };

/** 予約されている次のフレーム */
let nextFrame: FrameRequestCallback | null = null;

/** 画面の描画の時刻（ミリ秒） */
let frameTime = 0;

/** 指定した時間がたった後の描画を1回行う */
const advanceFrame = (elapsedMs: number) => {
  frameTime += elapsedMs;
  act(() => {
    const frame = nextFrame;
    nextFrame = null;
    frame?.(frameTime);
  });
};

/** ゲームループを1フレーム進める */
const step = () => advanceFrame(1000 / 60);

const press = (type: 'keydown' | 'keyup', key: string) => {
  act(() => {
    window.dispatchEvent(new KeyboardEvent(type, { key }));
  });
};

/** 全5ステージのボスを倒したことにして、エンディングまで進める */
const clearAllStages = (hook: Hook) => {
  for (let stage = 1; stage <= 5; stage++) {
    const gd = hook.current.gameData.current;
    gd.bossDefeated = true;
    gd.bossDefeatedTime = Date.now() - 3000;
    step();
  }
  expect(hook.current.gameState).toBe('ending');
};

/** タイトル画面を開く（ハイスコアの読み込みまで待つ） */
const openTitle = async (): Promise<Hook> => {
  const { result } = renderHook(() => useDeepSeaGame());
  await act(async () => {});
  return result;
};

const startPlaying = async (hook: Hook) => {
  await act(async () => hook.current.startGame());
};

/** 描画の時刻と一緒に進む時計にする */
const linkClock = () => {
  const start = Date.now() - frameTime;
  jest.spyOn(Date, 'now').mockImplementation(() => start + frameTime);
};

describe('useDeepSeaGame', () => {
  beforeEach(() => {
    localStorage.clear();
    nextFrame = null;
    // 敵の湧きやギミックの乱数で結果が揺れないようにする
    jest.spyOn(Math, 'random').mockReturnValue(0.99);
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => {
      nextFrame = cb;
      return 1;
    });
    jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {
      nextFrame = null;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('実績の保存', () => {
    test('テストモードでは、クリアしても実績を表示も保存もしないこと', async () => {
      const hook = await openTitle();
      [...TEST_MODE_SEQUENCE].forEach(key => press('keydown', key));
      expect(hook.current.testMode).toBe(true);

      await startPlaying(hook);
      clearAllStages(hook);

      expect(hook.current.newAchievements).toEqual([]);
      expect(loadAchievements().unlockedIds).toEqual([]);
    });

    test('通常のプレイでは、被弾せずにクリアすると「無傷の深海兵」を保存すること', async () => {
      const hook = await openTitle();
      await startPlaying(hook);
      clearAllStages(hook);

      expect(loadAchievements().unlockedIds).toEqual(expect.arrayContaining(['mission_complete', 'no_damage']));
    });

    test('一度でも被弾したら、ライフを回復してクリアしても「無傷の深海兵」を得られないこと', async () => {
      const hook = await openTitle();
      await startPlaying(hook);
      const gd = hook.current.gameData.current;
      const initialLives = hook.current.uiState.lives;

      gd.enemies.push(entityFactory.enemy(Math.random, 'basic', gd.player.x, gd.player.y));
      step();
      expect(hook.current.uiState.lives).toBe(initialLives - 1);
      gd.items.push(entityFactory.item(Math.random, gd.player.x, gd.player.y, 'life'));
      step();
      expect(hook.current.uiState.lives).toBe(initialLives);
      clearAllStages(hook);

      expect(loadAchievements().unlockedIds).toContain('mission_complete');
      expect(loadAchievements().unlockedIds).not.toContain('no_damage');
    });
  });

  describe('Caps Lock 中のキー入力', () => {
    test('大文字の Z で撃てること', async () => {
      const hook = await openTitle();
      await startPlaying(hook);

      press('keydown', 'Z');

      expect(hook.current.gameData.current.bullets).toHaveLength(1);
    });

    test('大文字の X でチャージを始め、離すと終わること', async () => {
      const hook = await openTitle();
      await startPlaying(hook);

      press('keydown', 'X');
      expect(hook.current.gameData.current.charging).toBe(true);
      press('keyup', 'X');
      expect(hook.current.gameData.current.charging).toBe(false);
    });

    test('押している間に大文字と小文字が切り替わっても、移動キーが押しっぱなしにならないこと', async () => {
      const hook = await openTitle();
      await startPlaying(hook);

      press('keydown', 'a');
      press('keyup', 'A');

      expect(hook.current.gameData.current.keys['a']).toBe(false);
    });
  });

  describe('画面の更新の速さ', () => {

    test.each([30, 60, 75, 120, 144])('%i Hz の画面でも、左を0.3秒押したときに動く距離が同じであること', async hz => {
      linkClock();
      const hook = await openTitle();
      await startPlaying(hook);
      advanceFrame(0);
      const gd = hook.current.gameData.current;
      // 海流の向きを固定する
      gd.currentDirection = -1;
      gd.currentChangeTime = Date.now();
      const startX = gd.player.x;

      press('keydown', 'ArrowLeft');
      for (let i = 0; i < Math.round(hz * 0.3); i++) advanceFrame(1000 / hz);

      // 0.3秒は18回分の更新。描画の区切りの都合で1回分まではずれてよい
      const perUpdate = CONFIG.player.speed + CURRENT_FORCE;
      expect(startX - gd.player.x).toBeGreaterThan(perUpdate * 16.9);
      expect(startX - gd.player.x).toBeLessThan(perUpdate * 19.1);
    });

    test('60Hz と 120Hz で、敵の落ちる速さが同じであること', async () => {
      const fall = async (hz: number) => {
        linkClock();
        const hook = await openTitle();
        await startPlaying(hook);
        advanceFrame(0);
        const gd = hook.current.gameData.current;
        gd.enemies = [entityFactory.enemy(Math.random, 'tank', 100, 100)];
        for (let i = 0; i < hz; i++) advanceFrame(1000 / hz);
        return gd.enemies[0].y - 100;
      };
      const at60 = await fall(60);
      expect(at60).toBeGreaterThan(50);
      expect(Math.abs((await fall(120)) - at60)).toBeLessThanOrEqual(ENEMY_CONFIG.tank.speed);
    });

    test('裏にあったタブに戻っても、たまった時間をまとめて進めないこと', async () => {
      linkClock();
      const hook = await openTitle();
      await startPlaying(hook);
      step();
      const gd = hook.current.gameData.current;
      const spawnTimer = gd.spawnTimer;
      gd.invincible = true;
      gd.invincibleEndTime = Date.now() + 1000;

      advanceFrame(60_000);

      expect(gd.spawnTimer - spawnTimer).toBeLessThanOrEqual(FRAME_MS * 4);
      // 時刻で決まる無敵時間も、裏にある間は減らない
      expect(gd.invincible).toBe(true);
      for (let i = 0; i < 62; i++) step();
      expect(gd.invincible).toBe(false);
    });
  });

  describe('押している間の連射', () => {
    /** 1秒進め、その間に撃った時刻を集める */
    const collectShots = (hook: Hook) => {
      const times = new Set<number>();
      for (let i = 0; i < 60; i++) {
        step();
        times.add(hook.current.gameData.current.lastShotTime);
      }
      return [...times];
    };

    /** 武器の間隔ごとに撃っているか（更新の区切りで1回分までは遅れてよい） */
    const expectSteadyFire = (times: number[]) => {
      expect(times.length).toBeGreaterThanOrEqual(7);
      for (let i = 1; i < times.length; i++) {
        expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(WEAPON_COOLDOWN.torpedo);
        expect(times[i] - times[i - 1]).toBeLessThan(WEAPON_COOLDOWN.torpedo + 18);
      }
    };

    test('Z を1回押したままにすると、キーリピートが無くても武器の間隔で撃ち続け、離すと止まること', async () => {
      linkClock();
      const hook = await openTitle();
      await startPlaying(hook);
      press('keydown', 'z');
      expectSteadyFire(collectShots(hook));
      press('keyup', 'z');
      expect(collectShots(hook)).toHaveLength(1);
    });

    test('SHOT ボタンでも撃ち続け、スティックを動かしても止まらないこと', async () => {
      linkClock();
      const hook = await openTitle();
      await startPlaying(hook);
      act(() => hook.current.handleTouchShoot(true));
      act(() => hook.current.handleTouchMove(1, -1));
      expectSteadyFire(collectShots(hook));
      act(() => hook.current.handleTouchShoot(false));
      expect(collectShots(hook)).toHaveLength(1);
    });
  });

  describe('溜めている間の連射', () => {
    test('Z を押したままでも、溜めている間は弾が増えず、放すと連射に戻ること', async () => {
      linkClock();
      const hook = await openTitle();
      await startPlaying(hook);
      const gd = hook.current.gameData.current;
      press('keydown', 'x');
      press('keydown', 'z');
      act(() => hook.current.handleTouchShoot(true));
      for (let i = 0; i < 60; i++) step();
      expect(gd.bullets).toHaveLength(0);

      press('keyup', 'x');
      expect(gd.bullets).toHaveLength(1);
      expect(gd.bullets[0].charged).toBe(true);
      step();
      expect(gd.bullets.filter(b => !b.charged)).toHaveLength(1);
    });
  });

  describe('練習', () => {
    /** 指定した面で失敗する */
    const failAt = (hook: Hook, stage: number) => {
      const gd = hook.current.gameData.current;
      while (hook.current.uiState.stage < stage) {
        gd.bossDefeated = true;
        gd.bossDefeatedTime = hook.current.now - 3000;
        step();
      }
      for (let i = 0; i < 9 && hook.current.gameState === 'playing'; i++) {
        gd.invincible = false;
        gd.enemies.push(entityFactory.enemy(Math.random, 'basic', gd.player.x, gd.player.y));
        step();
      }
      expect(hook.current.gameState).toBe('gameover');
    };
    const savedData = () => JSON.stringify(Object.entries(localStorage).sort());

    test('落ちた面から、その面に入った時の強さと満タンのライフで始まること', async () => {
      const hook = await openTitle();
      await startPlaying(hook);
      const gd = hook.current.gameData.current;
      gd.items.push(entityFactory.item(Math.random, gd.player.x, gd.player.y, 'power'));
      step();
      failAt(hook, 3);

      await act(async () => hook.current.startPractice());
      expect(hook.current.gameState).toBe('playing');
      expect(hook.current.uiState).toMatchObject({ stage: 3, isPractice: true, score: 0, lives: 3, power: 2 });
    });

    test('練習の失敗とクリアは、得点も実績も保存しないこと', async () => {
      const hook = await openTitle();
      await startPlaying(hook);
      failAt(hook, 3);
      const before = savedData();

      await act(async () => hook.current.startPractice());
      failAt(hook, 4);
      expect(hook.current.uiState.stage).toBe(4);
      await act(async () => hook.current.startPractice());
      for (let stage = 4; stage <= 5; stage++) {
        const gd = hook.current.gameData.current;
        gd.bossDefeated = true;
        gd.bossDefeatedTime = hook.current.now - 3000;
        step();
      }
      expect(hook.current.gameState).toBe('ending');
      expect(savedData()).toBe(before);
      expect(hook.current.newAchievements).toEqual([]);
    });

    test('練習の後に最初から始めると、ステージ1の本番に戻ること', async () => {
      const hook = await openTitle();
      await startPlaying(hook);
      failAt(hook, 2);
      await act(async () => hook.current.startPractice());
      failAt(hook, 2);
      await startPlaying(hook);
      expect(hook.current.uiState).toMatchObject({ stage: 1, isPractice: false, power: 1 });
    });
  });

  describe('画面の操作ボタンの表示', () => {
    /** jsdom に PointerEvent が無いので、同じ値を持つイベントで代える */
    const point = (pointerType: string) => act(() => {
      window.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType }));
    });

    test('最初は出さず、指で触ると出し、キーで操作すると隠すこと', async () => {
      const hook = await openTitle();
      await startPlaying(hook);
      expect(hook.current.showsTouchControls).toBe(false);
      point('mouse');
      expect(hook.current.showsTouchControls).toBe(false);
      point('touch');
      expect(hook.current.showsTouchControls).toBe(true);
      press('keydown', 'ArrowLeft');
      expect(hook.current.showsTouchControls).toBe(false);
    });

    test('隠れるとき、指で押していた操作を離した扱いにし、押したキーは残すこと', async () => {
      const hook = await openTitle();
      await startPlaying(hook);
      point('touch');
      act(() => hook.current.handleTouchMove(1, 0));
      act(() => hook.current.handleTouchShoot(true));
      act(() => hook.current.handleTouchCharge(true));
      press('keydown', 'ArrowLeft');
      const gd = hook.current.gameData.current;
      expect(gd.input).toEqual({ dx: 0, dy: 0 });
      expect(gd.charging).toBe(false);
      expect(gd.keys).toEqual({ ArrowLeft: true });
    });

    test('ポーズ中に「出す」にすると、キーで操作しても出たままになり、もう一度で隠せること', async () => {
      const hook = await openTitle();
      await startPlaying(hook);
      act(() => hook.current.togglePause());
      act(() => hook.current.toggleTouchControls());
      act(() => hook.current.togglePause());
      press('keydown', 'z');
      expect(hook.current.showsTouchControls).toBe(true);
      act(() => hook.current.toggleTouchControls());
      expect(hook.current.showsTouchControls).toBe(false);
    });
  });

  describe('ポーズ', () => {
    test.each(['Escape', 'p', 'P'])('%s で止まり、もう一度押すと続きから始まること', async key => {
      linkClock();
      const hook = await openTitle();
      await startPlaying(hook);
      step();
      const gd = hook.current.gameData.current;
      gd.enemies.push(entityFactory.enemy(Math.random, 'fast', 100, 100));
      gd.enemyBullets.push(entityFactory.enemyBullet(Math.random, 700, 100, { x: 0, y: 3 }));
      gd.invincible = true;
      gd.invincibleEndTime = hook.current.now + 1000;

      press('keydown', key);
      press('keyup', key);
      expect(hook.current.gameState).toBe('paused');
      const nowAtPause = hook.current.now;
      const position = () => [gd.enemies[0].y, gd.enemyBullets[0].y, gd.spawnTimer];
      const before = position();
      for (let i = 0; i < 300; i++) step();
      expect(position()).toEqual(before);

      press('keydown', key);
      expect(hook.current.gameState).toBe('playing');
      // 止まっていた5秒は、ゲームの中の時刻に入らない
      expect(hook.current.now).toBe(nowAtPause);
      step();
      expect(position()[0]).toBeGreaterThan(before[0]);
      expect(gd.invincible).toBe(true);
    });

    test('押していた操作を離した扱いにし、止まっている間の操作を受け取らないこと', async () => {
      const hook = await openTitle();
      await startPlaying(hook);
      press('keydown', 'ArrowLeft');
      act(() => hook.current.handleTouchMove(1, 1));
      act(() => hook.current.togglePause());
      press('keydown', 'z');
      const gd = hook.current.gameData.current;
      expect(gd.keys).toEqual({});
      expect(gd.input).toEqual({ dx: 0, dy: 0 });
      expect(gd.bullets).toHaveLength(0);
    });

    test('タイトルではポーズしないこと', async () => {
      const hook = await openTitle();
      press('keydown', 'Escape');
      expect(hook.current.gameState).toBe('title');
    });
  });

  describe('ボタンとキーの取り合い', () => {
    /** Space を押し、ブラウザの既定の動き（ボタンを押す）が止められたかを返す */
    const isSpaceBlocked = () => {
      const event = new KeyboardEvent('keydown', { key: ' ', cancelable: true });
      act(() => {
        window.dispatchEvent(event);
      });
      return event.defaultPrevented;
    };

    test('タイトルと結果の画面では Space を奪わず、プレイ中だけ止めること', async () => {
      const hook = await openTitle();
      expect(isSpaceBlocked()).toBe(false);
      await startPlaying(hook);
      expect(isSpaceBlocked()).toBe(true);
      clearAllStages(hook);
      expect(isSpaceBlocked()).toBe(false);
    });
  });

  describe('窓の選択が外れたとき', () => {
    const blur = () => {
      act(() => {
        window.dispatchEvent(new Event('blur'));
      });
    };

    test('押していた移動キーを離した扱いにすること', async () => {
      const hook = await openTitle();
      await startPlaying(hook);
      press('keydown', 'ArrowLeft');
      blur();
      expect(hook.current.gameData.current.keys['ArrowLeft']).toBeFalsy();
    });

    test('チャージも離した扱いにすること', async () => {
      const hook = await openTitle();
      await startPlaying(hook);
      press('keydown', 'x');
      blur();
      expect(hook.current.gameData.current.charging).toBe(false);
    });
  });
});
