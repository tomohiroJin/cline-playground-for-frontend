import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { GAMES } from '../games';
import type { GameManifest } from '../shared/game-manifest';
import GameListPage from './GameListPage';

// 登録表をテストごとに差し替える（読み込み時にも参照されるので、空の配列を先に用意して中身を入れ替える）
jest.mock('../games', () => ({ GAMES: [] }));
const mockGames = GAMES as GameManifest[];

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

const makeGame = (n: number): GameManifest => ({
  id: `g${n}`,
  path: `/g${n}`,
  title: `ゲーム${n}`,
  cardDescription: `説明${n}`,
  seoDescription: `SEO${n}`,
  cardImage: `img${n}.webp`,
  notice: { hasAudio: false, hasFlashing: false, recommendedDevice: 'both' },
  lastModified: '2026-01-01',
  loadPage: () => Promise.resolve({ default: () => null }),
});

/** 指定した番号のゲームを登録して一覧を描画し、カード一覧の領域を返す */
const renderWithGames = (numbers: number[]): HTMLElement => {
  mockGames.splice(0, mockGames.length, ...numbers.map(makeGame));
  render(
    <MemoryRouter>
      <GameListPage />
    </MemoryRouter>
  );
  return screen.getByLabelText('提供中のゲーム一覧');
};

const imageSources = (grid: HTMLElement): (string | null)[] =>
  within(grid)
    .queryAllByRole('img')
    .map((img) => img.getAttribute('src'));

describe('GameListPage（登録表の差し替え）', () => {
  it('登録表の順番どおりにカードが並び、リンク先が path になる', () => {
    const grid = renderWithGames([1, 2, 3, 4]);
    const links = within(grid).getAllByRole('link');

    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/g1', '/g2', '/g3', '/g4']);
    expect(links.map((a) => a.getAttribute('aria-label'))).toEqual(
      [1, 2, 3, 4].map((n) => `ゲーム${n} ゲームをプレイする`)
    );
  });

  it('位置だけで先頭3枚を先行読み込みし、1枚目だけ優先度を上げる', () => {
    const grid = renderWithGames([1, 2, 3, 4]);
    const images = within(grid).getAllByRole('img');

    expect(imageSources(grid)).toEqual(['img1.webp', 'img2.webp', 'img3.webp']);
    expect(images.map((img) => img.getAttribute('alt'))).toEqual(
      [1, 2, 3].map((n) => `ゲーム${n}のゲーム画面プレビュー`)
    );
    expect(images.map((img) => img.getAttribute('loading'))).toEqual(['eager', 'eager', 'eager']);
    expect(images.map((img) => img.getAttribute('fetchpriority'))).toEqual(['high', null, null]);
  });

  it('先頭のゲームを外すと、次の3本が先行読み込みになる', () => {
    const grid = renderWithGames([2, 3, 4, 5]);

    expect(imageSources(grid)).toEqual(['img2.webp', 'img3.webp', 'img4.webp']);
  });

  it('登録が2本でも表示できる', () => {
    const grid = renderWithGames([1, 2]);

    expect(within(grid).getAllByRole('link')).toHaveLength(2);
    expect(imageSources(grid)).toEqual(['img1.webp', 'img2.webp']);
  });
});
