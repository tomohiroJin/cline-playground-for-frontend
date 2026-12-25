/**
 * 画面遷移のハンドラのテスト
 */
import { renderHook } from '@testing-library/react';
import { useGameHandlers, type UseGameHandlersReturn } from './use-game-handlers';
import type { UseGameModeReturn } from './use-game-mode';
import type { UseScreenNavigationReturn } from './use-screen-navigation';
import type { UseUIOverlayStateReturn } from './use-ui-overlay-state';
import type { UseAudioManagerReturn } from './use-audio-manager';
import { FIELDS } from '../../domain/config';
import { ALL_STAGES, CHAPTER_1_STAGES } from '../../domain/dialogue-data';
import type { StageDefinition } from '../../domain/story';

const stageOf = (id: string): StageDefinition => CHAPTER_1_STAGES.find(s => s.id === id)!;

const setup = (modeOverrides: Partial<UseGameModeReturn> = {}, winner: string | null = null) => {
  const navigateTo = jest.fn();
  const startGame = jest.fn();
  const setPreloadUrls = jest.fn();
  const bgmStop = jest.fn();
  const mode = {
    gameMode: 'free',
    field: FIELDS[0],
    setCurrentStage: jest.fn(),
    setDifficulty: jest.fn(),
    setField: jest.fn(),
    setWinScore: jest.fn(),
    resetToFree: jest.fn(),
    ...modeOverrides,
  } as unknown as UseGameModeReturn;
  const ui = { setShowExitConfirm: jest.fn() } as unknown as UseUIOverlayStateReturn;
  const { result } = renderHook(() =>
    useGameHandlers({
      mode,
      nav: { navigateTo } as unknown as UseScreenNavigationReturn,
      ui,
      audio: { getSound: () => ({ bgmStop }) } as unknown as UseAudioManagerReturn,
      winner,
      startGame,
      setPreloadUrls,
    })
  );
  const handlers: UseGameHandlersReturn = result.current;
  return { handlers, mode, ui, navigateTo, startGame, setPreloadUrls, bgmStop };
};

describe('useGameHandlers', () => {
  describe('ステージの選択', () => {
    it('章の題名があるステージは題名の画面へ進む', () => {
      const { handlers, navigateTo } = setup();
      handlers.handleSelectStage(stageOf('1-1'));
      expect(navigateTo).toHaveBeenCalledWith('chapterTitle');
    });

    it('章の題名が無いステージは会話へ進む', () => {
      const { handlers, navigateTo } = setup();
      handlers.handleSelectStage(stageOf('1-2'));
      expect(navigateTo).toHaveBeenCalledWith('preDialogue');
    });

    it('ステージの設定を反映し、画像を先読みする', () => {
      const { handlers, mode, setPreloadUrls } = setup();
      const stage = stageOf('1-1');
      handlers.handleSelectStage(stage);
      expect(mode.setCurrentStage).toHaveBeenCalledWith(stage);
      expect(mode.setDifficulty).toHaveBeenCalledWith(stage.difficulty);
      expect(mode.setField).toHaveBeenCalledWith(FIELDS.find(f => f.id === stage.fieldId));
      expect(mode.setWinScore).toHaveBeenCalledWith(stage.winScore);
      expect(setPreloadUrls).toHaveBeenCalledWith(
        expect.arrayContaining(['/assets/backgrounds/bg-clubroom.webp'])
      );
    });

    it('次のステージへ進むと、一覧の次のステージを選ぶ', () => {
      const { handlers, mode } = setup({ currentStage: ALL_STAGES[0] });
      handlers.handleNextStage();
      expect(mode.setCurrentStage).toHaveBeenCalledWith(ALL_STAGES[1]);
    });

    it('最後のステージでは次へ進まない', () => {
      const { handlers, mode } = setup({ currentStage: ALL_STAGES[ALL_STAGES.length - 1] });
      handlers.handleNextStage();
      expect(mode.setCurrentStage).not.toHaveBeenCalled();
    });
  });

  it.each([
    ['handleChapterTitleComplete', 'preDialogue'],
    ['handlePreDialogueComplete', 'vsScreen'],
    ['handleVictoryCutInComplete', 'result'],
  ] as const)('%s は %s へ進む', (name, screen) => {
    const { handlers, navigateTo } = setup();
    handlers[name]();
    expect(navigateTo).toHaveBeenCalledWith(screen);
  });

  it('対戦画面が終わると、ステージのフィールドで試合を始める', () => {
    const { handlers, startGame } = setup({ gameMode: 'story', currentStage: stageOf('1-2') });
    handlers.handleVsComplete();
    expect(startGame).toHaveBeenCalledWith(FIELDS.find(f => f.id === stageOf('1-2').fieldId));
  });

  it('フリー対戦では、前に選んだステージではなく、選んだフィールドで始まる', () => {
    const { handlers, startGame } = setup({ gameMode: 'free', field: FIELDS[1], currentStage: stageOf('1-2') });
    handlers.handleVsComplete();
    expect(startGame).toHaveBeenCalledWith(FIELDS[1]);
  });

  describe('試合が終わったあと', () => {
    it.each([['story', 'postDialogue'], ['free', 'result']] as const)(
      '%s では %s へ進む',
      (gameMode, screen) => {
        const { handlers, navigateTo } = setup({ gameMode });
        handlers.handleScreenChange('result');
        expect(navigateTo).toHaveBeenCalledWith(screen);
      }
    );

    it.each([
      ['章の最後で勝つ', '1-3', 'player', 'victoryCutIn'],
      ['章の最後で負ける', '1-3', 'cpu', 'result'],
      ['章の途中で勝つ', '1-1', 'player', 'result'],
      ['章の途中で負ける', '1-1', 'cpu', 'result'],
    ])('%sと、会話のあとの行き先は決まっている（%s・%s → %s）', (_name, id, winner, screen) => {
      const { handlers, navigateTo } = setup({ currentStage: stageOf(id) }, winner);
      handlers.handlePostDialogueComplete();
      expect(navigateTo).toHaveBeenCalledWith(screen);
    });

    it('ステージが無ければ結果画面へ進む', () => {
      const { handlers, navigateTo } = setup({}, 'player');
      handlers.handlePostDialogueComplete();
      expect(navigateTo).toHaveBeenCalledWith('result');
    });
  });

  it('途中でやめると BGM を止めてメニューへ戻る', () => {
    const { handlers, mode, ui, bgmStop, navigateTo } = setup();
    handlers.handleExitConfirm();
    expect(ui.setShowExitConfirm).toHaveBeenCalledWith(false);
    expect(bgmStop).toHaveBeenCalled();
    expect(mode.resetToFree).toHaveBeenCalled();
    expect(navigateTo).toHaveBeenCalledWith('menu');
  });
});
