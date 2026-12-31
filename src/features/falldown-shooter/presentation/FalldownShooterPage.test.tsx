import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { manifest } from '../manifest';
import FalldownShooterPage from './FalldownShooterPage';

// モジュールのモック
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => jest.fn(),
}));

// requestAnimationFrameのモック
beforeAll(() => {
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
  jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
});

afterAll(() => {
  jest.restoreAllMocks();
});

describe('FalldownShooterPage', () => {
  test('見出しとスタート画面の題名が、一覧と同じであること', () => {
    render(<FalldownShooterPage />);
    expect(screen.getAllByRole('heading', { name: manifest.title })).toHaveLength(2);
  });

  test('ゲーム領域がアクセシビリティ属性を持っていること', () => {
    render(<FalldownShooterPage />);
    const gameArea = screen.getByRole('region', { name: /シューティングパズルゲーム画面/i });
    expect(gameArea).toBeInTheDocument();
  });

  test('必要なUI要素が表示されていること', () => {
    render(<FalldownShooterPage />);
    // ヘッダーアイコン
    expect(screen.getByText('🔊')).toBeInTheDocument(); // Sound enabled by default
    expect(screen.getByText('❓')).toBeInTheDocument(); // Help button

    // コントロールボタン
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThan(0);
  });

  test('スタートボタンをクリックするとゲームが開始すること', async () => {
    render(<FalldownShooterPage />);
    // スタートボタン（"Start"）を探してクリック
    // 初期状態は 'idle' で StartScreen が表示されているはず
    const startButton = screen.getByText('Start');
    expect(startButton).toBeInTheDocument();

    // クリック
    fireEvent.click(startButton);

    // Startボタンが消えることを確認
    await waitFor(() => {
      expect(screen.queryByText('Start')).not.toBeInTheDocument();
    });
  });
});
