// tone モジュールのモック（ESM パッケージのため Jest で変換できない）
jest.mock('tone', () => ({
  Synth: jest.fn().mockImplementation(() => ({
    toDestination: jest.fn().mockReturnThis(),
    triggerAttackRelease: jest.fn(),
  })),
  NoiseSynth: jest.fn().mockImplementation(() => ({
    toDestination: jest.fn().mockReturnThis(),
    triggerAttackRelease: jest.fn(),
  })),
  start: jest.fn(),
  getContext: jest.fn(),
}));

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { QuizScreen } from './QuizScreen';
import { GameStats, GameEvent, Question } from '../../../../domain/types';

// styled-components のアニメーション警告を抑制
beforeAll(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterAll(() => {
  jest.restoreAllMocks();
});

/** テスト用ゲーム統計 */
const mockStats: GameStats = {
  totalCorrect: 5,
  totalQuestions: 7,
  speeds: [3, 4, 5, 6, 3, 4, 5],
  debt: 10,
  emergencyCount: 1,
  emergencySuccess: 1,
  combo: 2,
  maxCombo: 3,
};

/** テスト用イベント */
const mockEvents: GameEvent[] = [
  { id: 'planning', name: 'プランニング', icon: '📋', description: '計画・合意', color: '#4d9fff' },
  { id: 'impl1', name: '実装（1回目）', icon: '⌨️', description: '作り始め', color: '#a78bfa' },
  { id: 'test1', name: 'テスト（1回目）', icon: '🧪', description: '確認', color: '#22d3ee' },
];

/** テスト用クイズ */
const mockQuiz: Question = {
  question: 'スクラムマスターの主な役割は？',
  options: ['プロジェクト管理', 'サーバント・リーダー', 'コード作成', '予算管理'],
  answer: 1,
};

describe('QuizScreen', () => {
  const defaultProps = {
    sprint: 0,
    sprintCount: 5,
    eventIndex: 0,
    events: mockEvents,
    quiz: mockQuiz,
    options: [0, 1, 2, 3],
    selectedAnswer: null,
    stats: mockStats,
    timer: 10,
    visible: true,
    emergencyMissDebt: 10,
    onAnswer: jest.fn(),
    onNext: jest.fn(),
    quizIndex: 0,
  };

  it('問題文が表示される', () => {
    render(<QuizScreen {...defaultProps} />);
    expect(screen.getByText('スクラムマスターの主な役割は？')).toBeInTheDocument();
  });

  it('選択肢が表示される', () => {
    render(<QuizScreen {...defaultProps} />);
    expect(screen.getByText('プロジェクト管理')).toBeInTheDocument();
    expect(screen.getByText('サーバント・リーダー')).toBeInTheDocument();
    expect(screen.getByText('コード作成')).toBeInTheDocument();
    expect(screen.getByText('予算管理')).toBeInTheDocument();
  });

  it('タイマーが表示される', () => {
    render(<QuizScreen {...defaultProps} />);
    expect(screen.getByText('10')).toBeInTheDocument();
  });

  it('選択肢クリックでonAnswerが呼ばれる', () => {
    const onAnswer = jest.fn();
    render(<QuizScreen {...defaultProps} onAnswer={onAnswer} />);

    fireEvent.click(screen.getByText('サーバント・リーダー'));
    expect(onAnswer).toHaveBeenCalledWith(1);
  });

  it('スプリント表示がある', () => {
    render(<QuizScreen {...defaultProps} />);
    expect(screen.getByText(/Sprint 1\/5/)).toBeInTheDocument();
  });

  it('回答後にCORRECTが表示される', () => {
    render(<QuizScreen {...defaultProps} selectedAnswer={1} />);
    expect(screen.getByText('✓ CORRECT')).toBeInTheDocument();
  });

  it('不正解時にINCORRECTが表示される', () => {
    render(<QuizScreen {...defaultProps} selectedAnswer={0} />);
    expect(screen.getByText('✗ INCORRECT')).toBeInTheDocument();
  });

  it('回答後にNextボタンが表示される', () => {
    render(<QuizScreen {...defaultProps} selectedAnswer={1} />);
    expect(screen.getByRole('button', { name: /Next/ })).toBeInTheDocument();
  });

  it('キーボードヒントが未回答時に表示される', () => {
    render(<QuizScreen {...defaultProps} />);
    expect(screen.getByText(/A\/B\/C\/D/)).toBeInTheDocument();
  });

  it('コンボが2以上でCOMBOが表示される', () => {
    render(<QuizScreen {...defaultProps} stats={{ ...mockStats, combo: 3 }} />);
    expect(screen.getByText(/COMBO/)).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('技術的負債が表示される', () => {
    render(<QuizScreen {...defaultProps} />);
    expect(screen.getByText(/10pt/)).toBeInTheDocument();
  });
});

describe('QuizScreen - ユーザー操作フロー', () => {
  const defaultProps = {
    sprint: 0,
    sprintCount: 5,
    eventIndex: 0,
    events: mockEvents,
    quiz: mockQuiz,
    options: [0, 1, 2, 3],
    selectedAnswer: null,
    stats: mockStats,
    timer: 10,
    visible: true,
    emergencyMissDebt: 10,
    onAnswer: jest.fn(),
    onNext: jest.fn(),
    quizIndex: 0,
  };

  it('選択肢をクリックすると回答コールバックが正しい引数で呼ばれる', () => {
    // Arrange
    const onAnswer = jest.fn();
    render(<QuizScreen {...defaultProps} onAnswer={onAnswer} />);

    // Act: 正解の選択肢をクリック
    fireEvent.click(screen.getByText('サーバント・リーダー'));

    // Assert
    expect(onAnswer).toHaveBeenCalledWith(1);
  });

  it('正解後にCORRECTフィードバックとNextボタンが表示される', () => {
    // Arrange & Act: 正解状態でレンダリング
    render(<QuizScreen {...defaultProps} selectedAnswer={1} />);

    // Assert
    expect(screen.getByText('✓ CORRECT')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Next/ })).toBeInTheDocument();
  });

  it('不正解後にINCORRECTフィードバックが表示される', () => {
    // Arrange & Act: 不正解状態でレンダリング
    render(<QuizScreen {...defaultProps} selectedAnswer={0} />);

    // Assert
    expect(screen.getByText('✗ INCORRECT')).toBeInTheDocument();
  });

  describe('緊急対応', () => {
    /** 2番目のマスが緊急対応のスプリント */
    const emergency: GameEvent = { id: 'emergency', name: '緊急対応', icon: '🚨', description: '障害対応', color: '#f00' };
    const props = { ...defaultProps, events: [mockEvents[0], emergency, mockEvents[2]] };

    it('番が来るまで、マスの列に緊急対応を見せない', () => {
      render(<QuizScreen {...props} eventIndex={0} />);
      expect(screen.queryByText('緊急対応')).not.toBeInTheDocument();
      expect(screen.getByText('実装（1回目）')).toBeInTheDocument();
    });

    it('番が来たら、負債のつけが返ってきたことと、外したときの負債を知らせる', () => {
      render(<QuizScreen {...props} eventIndex={1} stats={{ ...mockStats, debt: 12 }} />);
      expect(screen.getAllByText('緊急対応').length).toBeGreaterThan(0);
      expect(screen.getByText(/残していた負債が.*外すと負債が \+10pt/)).toBeInTheDocument();
    });

    it('外すと、負債が増えたことを知らせる', () => {
      render(<QuizScreen {...props} eventIndex={1} selectedAnswer={0} />);
      expect(screen.getByText(/負債が10pt 増えた/)).toBeInTheDocument();
    });
  });
});
