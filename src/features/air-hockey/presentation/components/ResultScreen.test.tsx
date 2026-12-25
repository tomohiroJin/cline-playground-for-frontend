/**
 * ResultScreen テスト
 * P2-05: リザルト画面改修 — キャラ表情差分・アンロック通知
 */
import React from 'react';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { ResultScreen } from './ResultScreen';
import type { Character } from '../../domain/types';

// Canvas getContext の元の実装を保持
const originalGetContext = HTMLCanvasElement.prototype.getContext;

beforeEach(() => {
  jest.useFakeTimers();
  let frameId = 0;
  // requestAnimationFrame のモック（カウントアップアニメーション制御用）
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    frameId += 1;
    setTimeout(() => cb(Date.now()), 16);
    return frameId;
  });
  jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  // カウントアップを即座に完了させるのに十分な大きさの値
  jest.spyOn(Date, 'now').mockReturnValue(999999);
  // Canvas のモック（ConfettiOverlay 対策）
  HTMLCanvasElement.prototype.getContext = jest.fn().mockReturnValue({
    clearRect: jest.fn(),
    save: jest.fn(),
    translate: jest.fn(),
    rotate: jest.fn(),
    fillRect: jest.fn(),
    restore: jest.fn(),
    fillStyle: '',
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  HTMLCanvasElement.prototype.getContext = originalGetContext;
});

// テスト用キャラクター定義
const playerCharacter: Character = {
  id: 'player',
  name: 'アキラ',
  icon: '/assets/characters/akira.png',
  color: '#3498db',
  reactions: { onScore: [], onConcede: [], onWin: [], onLose: [] },
  portrait: {
    normal: '/assets/portraits/akira-normal.png',
    happy: '/assets/portraits/akira-happy.png',
  },
};

const cpuCharacter: Character = {
  id: 'hiro',
  name: 'ヒロ',
  icon: '/assets/characters/hiro.png',
  color: '#e67e22',
  reactions: { onScore: [], onConcede: [], onWin: [], onLose: [] },
  portrait: {
    normal: '/assets/portraits/hiro-normal.png',
    happy: '/assets/portraits/hiro-happy.png',
  },
};

const cpuCharacterNoPortrait: Character = {
  id: 'rookie',
  name: 'ソウタ',
  icon: '/assets/characters/rookie.png',
  color: '#27ae60',
  reactions: { onScore: [], onConcede: [], onWin: [], onLose: [] },
};

const defaultProps = {
  winner: 'player' as string | null,
  scores: { p: 3, c: 1 },
  onBackToMenu: jest.fn(),
};

describe('ResultScreen', () => {
  describe('キャラ表情差分', () => {
    it('勝利時にプレイヤー happy + 対戦キャラ normal が表示される', () => {
      render(
        <ResultScreen
          {...defaultProps}
          winner="player"
          playerCharacter={playerCharacter}
          cpuCharacter={cpuCharacter}
        />,
      );

      // プレイヤー立ち絵: happy 表情
      const playerImg = screen.getByAltText('アキラ');
      expect(playerImg).toHaveAttribute('src', '/assets/portraits/akira-happy.png');

      // 対戦キャラ立ち絵: normal 表情
      const cpuImg = screen.getByAltText('ヒロ');
      expect(cpuImg).toHaveAttribute('src', '/assets/portraits/hiro-normal.png');
    });

    it('敗北時にプレイヤー normal + 対戦キャラ happy が表示される', () => {
      render(
        <ResultScreen
          {...defaultProps}
          winner="cpu"
          playerCharacter={playerCharacter}
          cpuCharacter={cpuCharacter}
        />,
      );

      // プレイヤー立ち絵: normal 表情
      const playerImg = screen.getByAltText('アキラ');
      expect(playerImg).toHaveAttribute('src', '/assets/portraits/akira-normal.png');

      // 対戦キャラ立ち絵: happy 表情
      const cpuImg = screen.getByAltText('ヒロ');
      expect(cpuImg).toHaveAttribute('src', '/assets/portraits/hiro-happy.png');
    });

    it('キャラ情報なし時に立ち絵が表示されない（後方互換性）', () => {
      render(<ResultScreen {...defaultProps} />);

      // 立ち絵画像が存在しない
      expect(screen.queryByAltText('アキラ')).not.toBeInTheDocument();
      expect(screen.queryByAltText('ヒロ')).not.toBeInTheDocument();
    });

    it('portrait 未定義のキャラは立ち絵を表示しない', () => {
      render(
        <ResultScreen
          {...defaultProps}
          playerCharacter={playerCharacter}
          cpuCharacter={cpuCharacterNoPortrait}
        />,
      );

      // プレイヤーの立ち絵は表示される
      expect(screen.getByAltText('アキラ')).toBeInTheDocument();
      // portrait 未定義のキャラは表示されない
      expect(screen.queryByAltText('ソウタ')).not.toBeInTheDocument();
    });
  });

  describe('アンロック通知', () => {
    it('アンロック通知が表示される', () => {
      render(
        <ResultScreen
          {...defaultProps}
          newlyUnlockedCharacterName="ヒロ"
        />,
      );

      const banner = screen.getByText(/ヒロが図鑑に追加されました！/);
      // 500ms ディレイ前は opacity: 0（非表示状態）
      expect(banner.parentElement).toHaveStyle({ opacity: 0 });

      // 500ms ディレイ後にフェードイン
      act(() => {
        jest.advanceTimersByTime(600);
      });

      expect(banner.parentElement).toHaveStyle({ opacity: 1 });
    });

    it('アンロック通知なし時にバナーが表示されない', () => {
      render(<ResultScreen {...defaultProps} />);

      act(() => {
        jest.advanceTimersByTime(2000);
      });

      expect(screen.queryByText(/図鑑に追加されました/)).not.toBeInTheDocument();
    });
  });

  describe('2P 対戦モード', () => {
    it('2P モードでキャラ名ありの場合「{キャラ名} Win!」が表示される', () => {
      render(
        <ResultScreen
          {...defaultProps}
          winner="player"
          is2PMode
          player1CharacterName="アキラ"
          player2CharacterName="ヒロ"
        />,
      );

      expect(screen.getByText('アキラ Win!')).toBeInTheDocument();
    });

    it('2P モードで player2 勝利時にキャラ名で表示される', () => {
      render(
        <ResultScreen
          {...defaultProps}
          winner="cpu"
          is2PMode
          player1CharacterName="アキラ"
          player2CharacterName="ヒロ"
        />,
      );

      expect(screen.getByText('ヒロ Win!')).toBeInTheDocument();
    });

    it('2P モードでキャラ名なしの場合「1P Win!」「2P Win!」にフォールバックする', () => {
      render(
        <ResultScreen
          {...defaultProps}
          winner="player"
          is2PMode
        />,
      );

      expect(screen.getByText('1P Win!')).toBeInTheDocument();
    });

    it('2P モードでは実績通知が表示されない', () => {
      render(
        <ResultScreen
          {...defaultProps}
          is2PMode
          newAchievements={[{ id: 'first_win', name: '初勝利', description: '初めて勝利', icon: '🏆' }]}
        />,
      );

      expect(screen.queryByText('初勝利')).not.toBeInTheDocument();
    });

    it('2P モードで「キャラ選択に戻る」ボタンが表示される', () => {
      const onBackToCharacterSelect = jest.fn();
      render(
        <ResultScreen
          {...defaultProps}
          is2PMode
          onBackToCharacterSelect={onBackToCharacterSelect}
        />,
      );

      expect(screen.getByText('キャラ選択に戻る')).toBeInTheDocument();
    });
  });

  describe('2v2 ペアマッチモード', () => {
    it('2v2 モードでチーム1勝利時に「チーム1 WIN!」が表示される', () => {
      render(
        <ResultScreen
          {...defaultProps}
          winner="player"
          is2v2Mode
          player1CharacterName="アキラ"
          player2CharacterName="ヒロ"
        />,
      );

      expect(screen.getByText('チーム1 WIN!')).toBeInTheDocument();
    });

    it('2v2 モードでチーム2勝利時に「チーム2 WIN!」が表示される', () => {
      render(
        <ResultScreen
          {...defaultProps}
          winner="cpu"
          is2v2Mode
          player1CharacterName="アキラ"
          player2CharacterName="ヒロ"
        />,
      );

      expect(screen.getByText('チーム2 WIN!')).toBeInTheDocument();
    });

    it('2v2 モードでは実績通知が表示されない', () => {
      render(
        <ResultScreen
          {...defaultProps}
          is2v2Mode
          newAchievements={[{ id: 'first_win', name: '初勝利', description: '初めて勝利', icon: '🏆' }]}
        />,
      );

      expect(screen.queryByText('初勝利')).not.toBeInTheDocument();
    });

    it('2v2 モードで「BACK TO MENU」ボタンが表示される', () => {
      render(
        <ResultScreen
          {...defaultProps}
          is2v2Mode
        />,
      );

      expect(screen.getByText('BACK TO MENU')).toBeInTheDocument();
    });

    it('2v2 モードで ally と enemy2 の立ち絵が表示される', () => {
      const allyChar: Character = {
        id: 'rookie', name: 'ソウタ', icon: '/assets/characters/rookie.png', color: '#27ae60',
        reactions: { onScore: [], onConcede: [], onWin: [], onLose: [] },
        portrait: { normal: '/assets/portraits/rookie-normal.png', happy: '/assets/portraits/rookie-happy.png' },
      };
      const enemy2: Character = {
        id: 'ace', name: 'レン', icon: '/assets/characters/ace.png', color: '#e74c3c',
        reactions: { onScore: [], onConcede: [], onWin: [], onLose: [] },
        portrait: { normal: '/assets/portraits/ace-normal.png', happy: '/assets/portraits/ace-happy.png' },
      };

      render(
        <ResultScreen
          {...defaultProps}
          winner="player"
          is2v2Mode
          playerCharacter={playerCharacter}
          cpuCharacter={cpuCharacter}
          allyCharacter={allyChar}
          enemyCharacter2={enemy2}
        />,
      );

      // 4 体のキャラクター立ち絵が表示される
      expect(screen.getByAltText('アキラ')).toBeInTheDocument();
      expect(screen.getByAltText('ソウタ')).toBeInTheDocument();
      expect(screen.getByAltText('ヒロ')).toBeInTheDocument();
      expect(screen.getByAltText('レン')).toBeInTheDocument();
    });

    it('2v2 モードで「チーム設定に戻る」ボタンが表示される', () => {
      const onBackToTeamSetup = jest.fn();
      render(
        <ResultScreen
          {...defaultProps}
          is2v2Mode
          onBackToTeamSetup={onBackToTeamSetup}
        />,
      );
      const button = screen.getByText('チーム設定に戻る');
      expect(button).toBeInTheDocument();
      fireEvent.click(button);
      expect(onBackToTeamSetup).toHaveBeenCalledTimes(1);
    });

    it('2v2 モードで「チーム設定に戻る」は onBackToTeamSetup 未指定時に非表示', () => {
      render(<ResultScreen {...defaultProps} is2v2Mode />);
      expect(screen.queryByText('チーム設定に戻る')).not.toBeInTheDocument();
    });

    it('2v2 モードでリプレイボタンが「同じ設定でリプレイ」と表示される', () => {
      render(
        <ResultScreen
          {...defaultProps}
          is2v2Mode
          onReplay={jest.fn()}
        />,
      );
      expect(screen.getByText('同じ設定でリプレイ')).toBeInTheDocument();
    });

    it('2v2 モードで立ち絵にチーム間区切りがある', () => {
      const allyChar: Character = {
        id: 'rookie', name: 'ソウタ', icon: '/assets/characters/rookie.png', color: '#27ae60',
        reactions: { onScore: [], onConcede: [], onWin: [], onLose: [] },
        portrait: { normal: '/assets/portraits/rookie-normal.png', happy: '/assets/portraits/rookie-happy.png' },
      };
      const enemy2: Character = {
        id: 'ace', name: 'レン', icon: '/assets/characters/ace.png', color: '#e74c3c',
        reactions: { onScore: [], onConcede: [], onWin: [], onLose: [] },
        portrait: { normal: '/assets/portraits/ace-normal.png', happy: '/assets/portraits/ace-happy.png' },
      };

      render(
        <ResultScreen
          {...defaultProps}
          winner="player"
          is2v2Mode
          playerCharacter={playerCharacter}
          cpuCharacter={cpuCharacter}
          allyCharacter={allyChar}
          enemyCharacter2={enemy2}
        />,
      );
      // チーム間区切りマーク
      expect(screen.getByTestId('team-separator')).toBeInTheDocument();
    });
  });
});

describe('MVP の表示', () => {
  const stats = {
    playerHits: 10, cpuHits: 0, maxPuckSpeed: 14.5, playerItemsCollected: 0, cpuItemsCollected: 0,
    playerSaves: 8, cpuSaves: 0, matchDuration: 0, maxDeficit: 0, playerItemTypes: [],
  };

  it('勝ったときに最も際立つ記録を出す（セーブは2倍で比べる）', () => {
    render(<ResultScreen {...defaultProps} winner="player" stats={stats} />);
    expect(screen.getByText(/MVP: Best Saves - 8/)).toBeInTheDocument();
  });

  it('負けたときは出さない', () => {
    render(<ResultScreen {...defaultProps} winner="cpu" stats={stats} />);
    expect(screen.queryByText(/MVP:/)).not.toBeInTheDocument();
  });
});

describe('フィールドとアイテムの解放の知らせ', () => {
  const props = { winner: 'player', scores: { p: 3, c: 1 }, onBackToMenu: jest.fn() };

  it('新しく解放したものをすべて知らせる', () => {
    render(<ResultScreen {...props} newUnlocks={['フィールド「Pillars」', 'アイテム「🛡 Shield」']} />);
    expect(screen.getByText('🔓 フィールド「Pillars」が解放されました！')).toBeInTheDocument();
    expect(screen.getByText('🔓 アイテム「🛡 Shield」が解放されました！')).toBeInTheDocument();
  });

  it('解放が無ければ何も出さない', () => {
    render(<ResultScreen {...props} newUnlocks={[]} />);
    expect(screen.queryByText(/解放されました/)).not.toBeInTheDocument();
  });
});
