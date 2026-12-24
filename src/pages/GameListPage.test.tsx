import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GameListPage from './GameListPage';
import { GAMES } from '../games';

// useScrollReveal で使用する API のモック
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: jest.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    addListener: jest.fn(),
    removeListener: jest.fn(),
    onchange: null,
    dispatchEvent: jest.fn(),
  })),
});

class MockIntersectionObserver {
  observe = jest.fn();
  unobserve = jest.fn();
  disconnect = jest.fn();
}
Object.defineProperty(window, 'IntersectionObserver', {
  writable: true,
  configurable: true,
  value: MockIntersectionObserver,
});

describe('GameListPage', () => {
  it('ゲームリストページが正しくレンダリングされること', () => {
    render(
      <MemoryRouter>
        <GameListPage />
      </MemoryRouter>
    );

    // タイトルとタイプライターが表示されていることを確認
    expect(screen.getByText('Game Platform')).toBeInTheDocument();
    // TypeWriter コンポーネント経由で表示されるため data-testid で確認
    expect(screen.getByTestId('typewriter')).toBeInTheDocument();

    // プレイボタンが表示されていることを確認 (登録表の全ゲーム)
    expect(screen.getAllByText(/Play Now/)).toHaveLength(GAMES.length);
  });

  it('迷宮の残響カードが表示されること', () => {
    render(
      <MemoryRouter>
        <GameListPage />
      </MemoryRouter>
    );

    expect(screen.getByText('迷宮の残響')).toBeInTheDocument();
    expect(screen.getByLabelText('迷宮の残響 ゲームをプレイする')).toBeInTheDocument();
  });

  it('KEYS & ARMSカードが表示されること', () => {
    render(
      <MemoryRouter>
        <GameListPage />
      </MemoryRouter>
    );

    expect(screen.getByText('KEYS & ARMS')).toBeInTheDocument();
    expect(screen.getByLabelText('KEYS & ARMS ゲームをプレイする')).toBeInTheDocument();
  });

  it('原始進化録 - PRIMAL PATHカードが表示されること', () => {
    render(
      <MemoryRouter>
        <GameListPage />
      </MemoryRouter>
    );

    expect(screen.getByText('原始進化録 - PRIMAL PATH')).toBeInTheDocument();
    expect(screen.getByLabelText('原始進化録 - PRIMAL PATH ゲームをプレイする')).toBeInTheDocument();
  });

  it('原始進化録の説明文にシナジー・イベント・実績の要素が含まれること', () => {
    render(
      <MemoryRouter>
        <GameListPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/シナジー.*イベント.*実績/)).toBeInTheDocument();
  });
});
