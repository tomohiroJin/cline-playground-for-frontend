import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { FalldownShooterGame } from './FalldownShooterGame';
import { blockDomain } from '../domain/block';
import { createBlock } from '../__tests__/helpers/factories';
import { gameAudio } from '../infrastructure/audio';
import { saveScore } from '../../../shared/storage/score-storage';

// ShareButton のモック
jest.mock('../../../shared/components/ShareButton', () => ({
  ShareButton: () => <button data-testid="share-button">Share</button>,
}));

// Audio のモック
jest.mock('../infrastructure/audio', () => ({
  gameAudio: {
    shoot: jest.fn(),
    hit: jest.fn(),
    land: jest.fn(),
    line: jest.fn(),
    power: jest.fn(),
    bomb: jest.fn(),
    over: jest.fn(),
    win: jest.fn(),
    skill: jest.fn(),
    charge: jest.fn(),
  },
}));

// score-storage のモック
jest.mock('../../../shared/storage/score-storage', () => ({
  saveScore: jest.fn().mockResolvedValue(undefined),
  getHighScore: jest.fn().mockResolvedValue(0),
  getScores: jest.fn().mockResolvedValue([]),
}));

jest.useFakeTimers();

describe('FalldownShooterGame 統合テスト', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('一時停止中は Space を奪わず、選んでいるボタンを押せること', () => {
    render(<FalldownShooterGame />);
    fireEvent.click(screen.getByText('Start'));
    const pressSpace = (target: Element) => fireEvent.keyDown(target, { key: ' ' });
    // fireEvent は、既定の動きが止められたら false を返す
    expect(pressSpace(document.body)).toBe(false);

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(pressSpace(screen.getByText(/Resume/))).toBe(true);

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByText(/Resume/)).not.toBeInTheDocument();
  });

  describe('ゲーム開始フロー', () => {
    test('初期状態でスタート画面が表示されること', () => {
      render(<FalldownShooterGame />);
      expect(screen.getByText('Start')).toBeInTheDocument();
    });

    test('Startボタンクリックでゲームが開始されること', async () => {
      render(<FalldownShooterGame />);
      fireEvent.click(screen.getByText('Start'));

      await waitFor(() => {
        expect(screen.queryByText('Start')).not.toBeInTheDocument();
      });
    });

    test('ゲーム開始後にステータスバーが表示されること', async () => {
      render(<FalldownShooterGame />);
      fireEvent.click(screen.getByText('Start'));

      await waitFor(() => {
        expect(screen.getByText('ST1')).toBeInTheDocument();
      });
    });
  });

  describe('UI要素', () => {
    test('サウンドトグルボタンが動作すること', () => {
      render(<FalldownShooterGame />);

      // 初期状態: サウンド ON
      expect(screen.getByText('🔊')).toBeInTheDocument();

      // クリックで OFF
      fireEvent.click(screen.getByText('🔊'));
      expect(screen.getByText('🔇')).toBeInTheDocument();

      // 再クリックで ON
      fireEvent.click(screen.getByText('🔇'));
      expect(screen.getByText('🔊')).toBeInTheDocument();
    });

    test('ヘルプボタンクリックでデモ画面が表示されること', () => {
      render(<FalldownShooterGame />);
      fireEvent.click(screen.getByText('❓'));
      // デモ画面のコンテンツが表示される
      expect(screen.getByText('🎮 遊び方')).toBeInTheDocument();
    });

    test('コントロールボタンが表示されること', () => {
      render(<FalldownShooterGame />);
      expect(screen.getByLabelText('左に移動')).toBeInTheDocument();
      expect(screen.getByLabelText('射撃')).toBeInTheDocument();
      expect(screen.getByLabelText('右に移動')).toBeInTheDocument();
    });

    test('難易度セレクターが表示されること', () => {
      render(<FalldownShooterGame />);
      expect(screen.getByText('Easy')).toBeInTheDocument();
      expect(screen.getByText('Normal')).toBeInTheDocument();
      expect(screen.getByText('Hard')).toBeInTheDocument();
    });
  });

  describe('スキルゲージ', () => {
    test('初期状態で0%が表示されること', () => {
      render(<FalldownShooterGame />);
      expect(screen.getByText('0%')).toBeInTheDocument();
    });
  });

  describe('ハイスコア表示', () => {
    test('ハイスコアが表示されること', async () => {
      render(<FalldownShooterGame />);
      await waitFor(() => {
        expect(screen.getByText(/High Score/)).toBeInTheDocument();
      });
    });
  });

  describe('デモ画面', () => {
    test('アイドル状態でデモが自動表示されること', () => {
      render(<FalldownShooterGame />);

      // 8秒アイドル
      act(() => {
        jest.advanceTimersByTime(8000);
      });

      expect(screen.getByText('🎮 遊び方')).toBeInTheDocument();
    });

    test('デモ画面クリックで閉じること', () => {
      render(<FalldownShooterGame />);

      // デモを表示
      fireEvent.click(screen.getByText('❓'));
      expect(screen.getByText('🎮 遊び方')).toBeInTheDocument();

      // デモコンテナをクリック（DemoContainerのonClick）
      const demoTitle = screen.getByText('🎮 遊び方');
      // 親のDemoContainer要素をクリック
      fireEvent.click(demoTitle.closest('div')!.parentElement!.parentElement!);
    });
  });

  describe('ポーズ機能', () => {
    test('ゲーム中にEscapeキーでポーズ画面が表示されること', async () => {
      render(<FalldownShooterGame />);

      // ゲームを開始
      fireEvent.click(screen.getByText('Start'));
      await waitFor(() => {
        expect(screen.queryByText('Start')).not.toBeInTheDocument();
      });

      // Escapeキーでポーズ
      act(() => {
        fireEvent.keyDown(window, { key: 'Escape' });
      });

      await waitFor(() => {
        expect(screen.getByText(/PAUSED/)).toBeInTheDocument();
      });
    });

    test('ポーズ中にResumeボタンでゲームが再開されること', async () => {
      render(<FalldownShooterGame />);

      // ゲームを開始
      fireEvent.click(screen.getByText('Start'));
      await waitFor(() => {
        expect(screen.queryByText('Start')).not.toBeInTheDocument();
      });

      // Escapeキーでポーズ
      act(() => {
        fireEvent.keyDown(window, { key: 'Escape' });
      });
      await waitFor(() => {
        expect(screen.getByText(/PAUSED/)).toBeInTheDocument();
      });

      // Resumeボタンでゲーム再開
      fireEvent.click(screen.getByText(/Resume/));
      await waitFor(() => {
        expect(screen.queryByText(/PAUSED/)).not.toBeInTheDocument();
      });
    });

    test('ポーズ中にTitleボタンでタイトルに戻ること', async () => {
      render(<FalldownShooterGame />);

      // ゲームを開始
      fireEvent.click(screen.getByText('Start'));
      await waitFor(() => {
        expect(screen.queryByText('Start')).not.toBeInTheDocument();
      });

      // Escapeキーでポーズ
      act(() => {
        fireEvent.keyDown(window, { key: 'Escape' });
      });
      await waitFor(() => {
        expect(screen.getByText(/PAUSED/)).toBeInTheDocument();
      });

      // Titleボタンでタイトルに戻る
      fireEvent.click(screen.getByText(/Title/));
      await waitFor(() => {
        expect(screen.getByText('Start')).toBeInTheDocument();
      });
    });
  });

  describe('難易度選択', () => {
    test('難易度を変更できること', () => {
      render(<FalldownShooterGame />);

      // 初期状態: Normal が選択されている
      const normalBtn = screen.getByText('Normal');
      expect(normalBtn).toBeInTheDocument();

      // Easy に変更
      fireEvent.click(screen.getByText('Easy'));

      // Easy が選択状態に（ボタンが存在し続けること）
      expect(screen.getByText('Easy')).toBeInTheDocument();
    });

    test('Hard を選択してゲームを開始できること', async () => {
      render(<FalldownShooterGame />);

      // Hard に変更
      fireEvent.click(screen.getByText('Hard'));

      // ゲームを開始
      fireEvent.click(screen.getByText('Start'));
      await waitFor(() => {
        expect(screen.queryByText('Start')).not.toBeInTheDocument();
      });
    });
  });

  describe('ランキング機能', () => {
    test('スタート画面からランキングを表示できること', async () => {
      render(<FalldownShooterGame />);

      // ランキングボタン（🏆）をクリック
      const trophyButtons = screen.getAllByText('🏆');
      fireEvent.click(trophyButtons[0]);

      await waitFor(() => {
        expect(screen.getByText(/ランキング/)).toBeInTheDocument();
      });
    });

    test('ランキング画面でCloseボタンで閉じられること', async () => {
      render(<FalldownShooterGame />);

      // ランキング画面を開く
      const trophyButtons = screen.getAllByText('🏆');
      fireEvent.click(trophyButtons[0]);

      await waitFor(() => {
        expect(screen.getByText(/ランキング/)).toBeInTheDocument();
      });

      // Closeボタンで閉じる
      fireEvent.click(screen.getByText('Close'));
      await waitFor(() => {
        expect(screen.queryByText(/ランキング/)).not.toBeInTheDocument();
      });
    });

    test('スコアがない場合にメッセージが表示されること', async () => {
      render(<FalldownShooterGame />);

      // ランキング画面を開く
      const trophyButtons = screen.getAllByText('🏆');
      fireEvent.click(trophyButtons[0]);

      await waitFor(() => {
        expect(screen.getByText('スコアがありません')).toBeInTheDocument();
      });
    });
  });

  describe('ライン消しの演出', () => {
    /** 最初の出現（100ms）と着地（最大600ms）が済む時間 */
    const FIRST_LINE_CLEAR_MS = 650;

    beforeEach(() => {
      // 最下段をちょうど埋めるブロックだけを出し、着地と同時に1ライン消えるようにする
      jest
        .spyOn(blockDomain, 'create')
        .mockImplementation(() => createBlock({ x: 0, y: 17, shape: [Array(12).fill(1)] }));
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    /** 演出が見えるところまで少しずつ進める */
    const advanceUntilFloatingScore = () => {
      for (let t = 0; t < FIRST_LINE_CLEAR_MS && !screen.queryByText(/^\+\d+$/); t += 10) {
        act(() => {
          jest.advanceTimersByTime(10);
        });
      }
    };

    test('浮かぶ数字が、難易度とステージの倍率を含む実際の点と一致すること', () => {
      render(<FalldownShooterGame />);
      fireEvent.click(screen.getByText('Hard'));
      fireEvent.click(screen.getByText('Start'));
      advanceUntilFloatingScore();
      // ステージ1: 100 × 難易度1.5
      expect(screen.getByText('+150')).toBeInTheDocument();

      act(() => {
        jest.advanceTimersByTime(2000);
      });
      fireEvent.click(screen.getByText(/Next/));
      advanceUntilFloatingScore();
      // ステージ2: 100 × 2 × 難易度1.5
      expect(screen.getByText('+300')).toBeInTheDocument();
      expect(screen.getAllByText(/450/).length).toBeGreaterThan(0);
    });

    test('ライン消しで盤面が小さく揺れること', () => {
      const { container } = render(<FalldownShooterGame />);
      fireEvent.click(screen.getByText('Start'));
      expect(container.querySelector('[style*="shake-"]')).toBeNull();
      advanceUntilFloatingScore();
      expect(container.querySelector('[style*="shake-2 200ms"]')).not.toBeNull();
    });
  });

  describe('長押し', () => {
    const shotsDuring = (hold: () => void, release: () => void): number[] => {
      const { unmount } = render(<FalldownShooterGame />);
      fireEvent.click(screen.getByText('Start'));
      const shoot = gameAudio.shoot as jest.Mock;
      hold();
      act(() => { jest.advanceTimersByTime(1000); });
      const held = shoot.mock.calls.length;
      release();
      act(() => { jest.advanceTimersByTime(1000); });
      const after = shoot.mock.calls.length - held;
      shoot.mockClear();
      unmount();
      return [held, after];
    };

    test('Space でも射撃ボタンでも、押している間だけ同じ間隔で連射すること', () => {
      const byKey = shotsDuring(
        () => fireEvent.keyDown(window, { key: ' ' }),
        () => fireEvent.keyUp(window, { key: ' ' })
      );
      const byButton = shotsDuring(
        () => fireEvent.pointerDown(screen.getByLabelText('射撃')),
        () => fireEvent.pointerUp(screen.getByLabelText('射撃'))
      );
      expect(byKey[0]).toBeGreaterThanOrEqual(5);
      expect(byKey[1]).toBe(0);
      expect(byButton).toEqual(byKey);
    });
  });

  describe('エンドレス', () => {
    test('4面をクリアすると続きへ進め、途中でやめても別枠のランキングに残ること', async () => {
      // どのステージも、数本まとめて揃うブロックだけが落ちてくるようにする
      jest.spyOn(blockDomain, 'create').mockImplementation(() =>
        createBlock({ id: `full-${Math.random()}`, y: 0, shape: Array.from({ length: 4 }, () => Array(12).fill(1)) })
      );
      const advanceUntil = (label: RegExp) => {
        for (let ms = 0; ms < 60_000 && !screen.queryByText(label); ms += 50) {
          act(() => { jest.advanceTimersByTime(50); });
        }
        return screen.getByText(label);
      };
      render(<FalldownShooterGame />);
      fireEvent.click(screen.getByText('Start'));
      for (const cleared of [/Stage 1 Clear/, /Stage 2 Clear/, /Stage 3 Clear/]) {
        advanceUntil(cleared);
        fireEvent.click(screen.getByText('Next'));
      }
      fireEvent.click(advanceUntil(/エンドレスへ/));
      expect(screen.getByText('ST5')).toBeInTheDocument();
      expect(saveScore).not.toHaveBeenCalledWith(expect.anything(), expect.anything(), 'normal-endless');

      fireEvent.keyDown(window, { key: 'Escape' });
      await act(async () => { fireEvent.click(screen.getByText(/Title/)); });
      expect(saveScore).toHaveBeenLastCalledWith('falling-shooter', expect.any(Number), 'normal-endless');
      jest.restoreAllMocks();
    });
  });
});
