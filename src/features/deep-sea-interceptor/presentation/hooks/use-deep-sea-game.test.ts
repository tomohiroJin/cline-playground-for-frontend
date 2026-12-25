// ============================================================================
// Deep Sea Interceptor - メインゲームフックのテスト
// ============================================================================

import { act, renderHook } from '@testing-library/react';
import { useDeepSeaGame } from './use-deep-sea-game';
import { loadAchievements } from '../../infrastructure/achievement-storage';
import { CONFIG, CURRENT_FORCE, FRAME_MS } from '../../domain/constants';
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
    /** 描画の時刻と一緒に進む時計 */
    const useLinkedClock = () => {
      const start = Date.now() - frameTime;
      jest.spyOn(Date, 'now').mockImplementation(() => start + frameTime);
    };

    test.each([30, 60, 75, 120, 144])('%i Hz の画面でも、左を0.3秒押したときに動く距離が同じであること', async hz => {
      useLinkedClock();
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

    test('裏にあったタブに戻っても、たまった時間をまとめて進めないこと', async () => {
      useLinkedClock();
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
