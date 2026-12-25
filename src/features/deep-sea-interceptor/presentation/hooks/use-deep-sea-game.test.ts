// ============================================================================
// Deep Sea Interceptor - メインゲームフックのテスト
// ============================================================================

import { act, renderHook } from '@testing-library/react';
import { useDeepSeaGame } from './use-deep-sea-game';
import { loadAchievements } from '../../infrastructure/achievement-storage';
import { entityFactory } from '../../domain/entity-factory';
import { TEST_MODE_SEQUENCE } from '../../domain/test-mode';

type Hook = { current: ReturnType<typeof useDeepSeaGame> };

/** 予約されている次のフレーム */
let nextFrame: FrameRequestCallback | null = null;

/** ゲームループを1フレーム進める */
const step = () => {
  act(() => {
    const frame = nextFrame;
    nextFrame = null;
    frame?.(0);
  });
};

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
});
