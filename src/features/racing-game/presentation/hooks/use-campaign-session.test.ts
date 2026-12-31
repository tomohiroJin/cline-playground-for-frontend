// useCampaignSession の単体テスト

import { renderHook, act } from '@testing-library/react';
import type { CampaignProgressPort } from '../../application/ports/campaign-progress-port';
import { createInitialProgress } from '../../domain/race/campaign-progress';
import { getStage } from '../../domain/race/stage-catalog';
import type { StageId } from '../../domain/race/stage';
import { useCampaignSession, type UseCampaignSessionResult } from './use-campaign-session';

const createInMemoryPort = (): CampaignProgressPort & { _saved: ReturnType<typeof createInitialProgress> | null } => {
  let stored: ReturnType<typeof createInitialProgress> = createInitialProgress();
  return {
    _saved: null,
    load: () => stored,
    save: (p) => { stored = p; },
    clear: () => { stored = createInitialProgress(); },
  };
};

describe('useCampaignSession', () => {
  it('初期 phase は menu, lives は 3', () => {
    const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
    expect(result.current.phase).toBe('menu');
    expect(result.current.livesRemaining).toBe(3);
  });

  it('enterStageSelect で stage_select へ。lives は 3 にリセット', () => {
    const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
    act(() => result.current.enterStageSelect());
    expect(result.current.phase).toBe('stage_select');
    expect(result.current.livesRemaining).toBe(3);
  });

  it('selectStage で racing に遷移、currentStage が設定される', () => {
    const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
    const stage = getStage(1);
    act(() => result.current.enterStageSelect());
    act(() => result.current.selectStage(stage));
    expect(result.current.phase).toBe('racing');
    expect(result.current.currentStage).toBe(stage);
  });

  it('handleClear で進捗が保存され stage_clear へ', () => {
    const port = createInMemoryPort();
    const { result } = renderHook(() => useCampaignSession(port));
    act(() => result.current.enterStageSelect());
    act(() => result.current.selectStage(getStage(1)));
    act(() => result.current.handleClear(50, 'GOLD'));
    expect(result.current.phase).toBe('stage_clear');
    expect(result.current.progress.records[1].rank).toBe('GOLD');
    expect(result.current.progress.highestUnlocked).toBe(2);
    expect(port.load().records[1].rank).toBe('GOLD');  // 永続化
  });

  it('handleTimeUp で lives 減少。残あれば retry（リトライ確認）へ', () => {
    const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
    act(() => result.current.enterStageSelect());
    act(() => result.current.selectStage(getStage(1)));
    act(() => result.current.handleTimeUp());
    expect(result.current.livesRemaining).toBe(2);
    expect(result.current.phase).toBe('retry');  // spec §2.4: 残機 > 0 はリトライ確認へ
  });

  it('retry から retryStage で同ステージへ復帰（racing）。lives は維持される', () => {
    const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
    act(() => result.current.enterStageSelect());
    act(() => result.current.selectStage(getStage(1)));
    act(() => result.current.handleTimeUp());
    expect(result.current.phase).toBe('retry');
    act(() => result.current.retryStage());
    expect(result.current.phase).toBe('racing');
    expect(result.current.livesRemaining).toBe(2);  // STAGE SELECT を経由しないのでリセットされない
  });

  it('lives 0 で game_over へ', () => {
    const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
    act(() => result.current.enterStageSelect());
    act(() => result.current.selectStage(getStage(1)));
    act(() => result.current.handleTimeUp());
    act(() => result.current.handleTimeUp());
    act(() => result.current.handleTimeUp());
    expect(result.current.livesRemaining).toBe(0);
    expect(result.current.phase).toBe('game_over');
  });

  it('game_over から returnToStageSelect で stage_select に戻り、lives は 3 にリセットされる', () => {
    const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
    act(() => result.current.enterStageSelect());
    act(() => result.current.selectStage(getStage(1)));
    act(() => result.current.handleTimeUp());
    act(() => result.current.handleTimeUp());
    act(() => result.current.handleTimeUp());
    act(() => result.current.returnToStageSelect());
    expect(result.current.phase).toBe('stage_select');
    expect(result.current.livesRemaining).toBe(3);
  });

  it('全 8 ステージクリア → continueAfterClear で ending へ', () => {
    const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
    act(() => result.current.enterStageSelect());
    for (let i = 1; i <= 8; i++) {
      const id = i as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
      act(() => result.current.selectStage(getStage(id)));
      act(() => result.current.handleClear(50, 'GOLD'));
    }
    act(() => result.current.continueAfterClear());
    expect(result.current.phase).toBe('ending');
    expect(result.current.canReplayEnding).toBe(true);
  });

  describe('分岐ステージ', () => {
    it('ルートを選んでから走り出し、選んだルートを保存する', () => {
      const port = createInMemoryPort();
      const { result } = renderHook(() => useCampaignSession(port));
      act(() => result.current.selectStage(getStage(3)));
      expect(result.current.phase).toBe('branch_select');
      act(() => result.current.confirmBranch('b'));
      expect(result.current.phase).toBe('racing');
      expect(result.current.currentBranch).toBe('b');
      expect(port.load().records[3].chosenBranch).toBe('b');
      act(() => result.current.handleClear(50, 'GOLD'));
      expect(port.load().records[3].branchRecords).toEqual({ b: { bestTimeSec: 50, rank: 'GOLD' } });
    });

    it('ルートごとに、持ち時間とメダルの基準が変わる', () => {
      const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
      const goldOf = (side: 'a' | 'b') => {
        act(() => result.current.selectStage(getStage(5)));
        act(() => result.current.confirmBranch(side));
        return result.current.currentStage?.goldRankTimeSec;
      };
      expect(goldOf('b')).toBe(getStage(5).branch?.b.timing?.goldRankTimeSec);
      expect(goldOf('a')).toBe(getStage(5).goldRankTimeSec); // b の値を持ち越さない
    });

    it('時間切れから再挑戦しても、同じルートを走る', () => {
      const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
      act(() => result.current.selectStage(getStage(3)));
      act(() => result.current.confirmBranch('b'));
      act(() => result.current.handleTimeUp());
      act(() => result.current.retryStage());
      expect(result.current.phase).toBe('racing');
      expect(result.current.currentBranch).toBe('b');
    });

    it('分岐の無いステージでは、前のステージのルートを持ち越さない', () => {
      const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
      act(() => result.current.selectStage(getStage(3)));
      act(() => result.current.confirmBranch('b'));
      act(() => result.current.returnToStageSelect());
      act(() => result.current.selectStage(getStage(4)));
      expect(result.current.phase).toBe('racing');
      expect(result.current.currentBranch).toBeUndefined();
    });
  });

  describe('HARD', () => {
    const clear = (session: { current: UseCampaignSessionResult }, id: StageId) => {
      act(() => session.current.selectStage(getStage(id)));
      if (session.current.phase === 'branch_select') act(() => session.current.confirmBranch('a'));
      act(() => session.current.handleClear(50, 'GOLD'));
      act(() => session.current.continueAfterClear());
    };
    const ALL: readonly StageId[] = [1, 2, 3, 4, 5, 6, 7, 8];

    it('全ステージをクリアするまで選べない', () => {
      const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
      act(() => result.current.selectDifficulty('HARD'));
      expect(result.current.difficulty).toBe('NORMAL');
    });

    it('全クリアの後に選べ、持ち時間が 0.9 倍になり、記録は NORMAL と別に残る', () => {
      const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
      ALL.forEach(id => clear(result, id));
      act(() => result.current.returnToStageSelect());
      act(() => result.current.selectDifficulty('HARD'));
      act(() => result.current.selectStage(getStage(1)));
      expect(result.current.currentStage?.initialTimeSec).toBeCloseTo(getStage(1).initialTimeSec * 0.9);

      act(() => result.current.handleClear(30, 'GOLD'));
      expect(result.current.progress.hardRecords[1].bestTimeSec).toBe(30);
      expect(result.current.progress.records[1].bestTimeSec).toBe(50);
    });

    it('エンディングは、最終ステージのクリアと、HARD の最後の1つのクリアの後にだけ出る', () => {
      const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
      ALL.forEach(id => clear(result, id));
      expect(result.current.phase).toBe('ending');
      expect(result.current.endingSeen).toBe(false);

      // 全クリアの後に1つ目を走り直しても、毎回エンディングへは行かない
      clear(result, 1);
      expect(result.current.phase).toBe('stage_select');
      clear(result, 8);
      expect(result.current.phase).toBe('ending');
      expect(result.current.endingSeen).toBe(true);

      act(() => result.current.returnToStageSelect());
      act(() => result.current.selectDifficulty('HARD'));
      ([8, 7, 6, 5, 4, 3, 2] as const).forEach(id => {
        clear(result, id);
        expect(result.current.phase).toBe('stage_select');
      });
      clear(result, 1);
      expect(result.current.phase).toBe('ending');
    });

    it('進捗を消すと NORMAL に戻る', () => {
      const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
      ALL.forEach(id => clear(result, id));
      act(() => result.current.selectDifficulty('HARD'));
      act(() => result.current.resetAllProgress());
      expect(result.current.difficulty).toBe('NORMAL');
    });
  });

  it('未完了状態では continueAfterClear で stage_select に戻る', () => {
    const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
    act(() => result.current.enterStageSelect());
    act(() => result.current.selectStage(getStage(1)));
    act(() => result.current.handleClear(50, 'GOLD'));
    act(() => result.current.continueAfterClear());
    expect(result.current.phase).toBe('stage_select');
  });

  it('resetAllProgress で進捗が初期化される', () => {
    const { result } = renderHook(() => useCampaignSession(createInMemoryPort()));
    act(() => result.current.enterStageSelect());
    act(() => result.current.selectStage(getStage(1)));
    act(() => result.current.handleClear(50, 'GOLD'));
    act(() => result.current.resetAllProgress());
    expect(result.current.progress.records[1].rank).toBe('NONE');
    expect(result.current.progress.highestUnlocked).toBe(1);
  });
});
