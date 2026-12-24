import React from 'react';
import * as ReactRouterDom from 'react-router-dom';
import * as StyledComponents from 'styled-components';
import { fireEvent, render, screen } from '@testing-library/react';
import type { GameManifest } from './shared/game-manifest';

const { MemoryRouter } = ReactRouterDom;

// GameListPage（useScrollReveal）で使用する API のモック
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: jest.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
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

const NOTICE_KEY = 'game-notice-accepted:/new-game';

const existingGame: GameManifest = {
  id: 'g1',
  path: '/g1',
  title: 'ゲーム1',
  cardDescription: '説明1',
  seoDescription: 'SEO1',
  cardImage: 'img1.webp',
  notice: { hasAudio: false, hasFlashing: false, recommendedDevice: 'both' },
  lastModified: '2026-01-01',
  loadPage: () => Promise.resolve({ default: () => <div>ゲーム1画面</div> }),
};

const loadNewGamePage = jest.fn(() =>
  Promise.resolve({ default: () => <div>新ゲーム画面</div> })
);

const newGame: GameManifest = {
  id: 'new-game',
  path: '/new-game',
  title: '新ゲーム',
  cardDescription: '新ゲームの説明',
  seoDescription: '新ゲームのSEO説明',
  cardImage: 'new.webp',
  notice: { hasAudio: true, hasFlashing: false, recommendedDevice: 'both' },
  lastModified: '2026-01-02',
  loadPage: loadNewGamePage,
};

/**
 * 登録表を差し替えて App を読み直し、指定したパスで描画する
 * App と site-seo-data は読み込み時に GAMES を使うため、差し替えごとに読み直す。
 * React などコンテキストを共有するライブラリは二重に読み込まれないよう固定する。
 */
const renderApp = (games: readonly GameManifest[], path: string) => {
  let App: React.ComponentType | undefined;
  jest.isolateModules(() => {
    jest.doMock('react', () => React);
    jest.doMock('react-router-dom', () => ReactRouterDom);
    jest.doMock('styled-components', () => StyledComponents);
    jest.doMock('./games', () => ({ GAMES: games }));
    App = jest.requireActual<typeof import('./App')>('./App').default;
  });
  if (!App) throw new Error('App を読み込めませんでした');
  const LoadedApp = App;
  const ui = () => (
    <MemoryRouter initialEntries={[path]}>
      <LoadedApp />
    </MemoryRouter>
  );
  const { rerender } = render(ui());
  return { rerenderApp: () => rerender(ui()) };
};

const linkTargets = (): (string | null)[] =>
  screen.getAllByRole('link').map((link) => link.getAttribute('href'));

const metaContent = (selector: string): string | null | undefined =>
  document.querySelector(selector)?.getAttribute('content');

/** 指定した種類の JSON-LD を取得する */
const findJsonLd = (type: string): Record<string, unknown> | undefined =>
  Array.from(document.querySelectorAll('script[type="application/ld+json"]'))
    .map((script): Record<string, unknown> => JSON.parse(script.textContent ?? '{}'))
    .find((data) => data['@type'] === type);

describe('登録表の差し替え', () => {
  beforeEach(() => {
    localStorage.clear();
    loadNewGamePage.mockClear();
    document.title = '';
    document.head.innerHTML = `
      <meta name="description" content="元の説明">
      <meta property="og:title" content="元の題名">
      <meta property="og:description" content="元の説明">
      <meta property="og:url" content="https://example.com/">
    `;
  });

  it('登録表に足したゲームが一覧・本数・ItemList に出る', () => {
    renderApp([existingGame, newGame], '/');

    expect(linkTargets()).toEqual(expect.arrayContaining(['/g1', '/new-game']));
    expect(metaContent('meta[name="description"]')).toMatch(/^2種類の無料ブラウザゲーム/);

    const itemList = findJsonLd('ItemList');
    expect(itemList?.numberOfItems).toBe(2);
    expect(itemList?.description).toBe('2種類の無料ブラウザゲーム');
    expect(itemList?.itemListElement).toEqual([
      expect.objectContaining({ position: 1, name: 'ゲーム1' }),
      {
        '@type': 'ListItem',
        position: 2,
        url: 'https://play.niku9.click/new-game',
        name: '新ゲーム',
        description: '新ゲームのSEO説明',
      },
    ]);
  });

  it('足したゲームのページが開き、注意書き・タイトル・説明・OGP・構造化データが揃う', async () => {
    renderApp([existingGame, newGame], '/new-game');

    expect(screen.getByRole('dialog')).toHaveTextContent('新ゲーム');
    expect(screen.getByRole('dialog')).toHaveTextContent('音量にご注意ください');
    expect(document.title).toBe('新ゲーム | Game Platform');
    expect(metaContent('meta[name="description"]')).toBe('新ゲームのSEO説明');
    expect(metaContent('meta[property="og:title"]')).toBe('新ゲーム - Game Platform');
    expect(metaContent('meta[property="og:description"]')).toBe('新ゲームのSEO説明');
    expect(metaContent('meta[property="og:url"]')).toBe('https://play.niku9.click/new-game');
    expect(findJsonLd('VideoGame')).toMatchObject({
      name: '新ゲーム',
      description: '新ゲームのSEO説明',
      url: 'https://play.niku9.click/new-game',
    });
    expect(findJsonLd('BreadcrumbList')?.itemListElement).toEqual([
      expect.objectContaining({ name: 'ホーム', item: 'https://play.niku9.click/' }),
      expect.objectContaining({ name: '新ゲーム', item: 'https://play.niku9.click/new-game' }),
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'OK' }));

    expect(await screen.findByText('新ゲーム画面')).toBeInTheDocument();
    expect(localStorage.getItem(NOTICE_KEY)).toBe('true');
  });

  it('受諾済みなら注意書きを出さない', async () => {
    localStorage.setItem(NOTICE_KEY, 'true');
    renderApp([existingGame, newGame], '/new-game');

    expect(await screen.findByText('新ゲーム画面')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('App を再描画してもゲーム画面を作り直さない', async () => {
    localStorage.setItem(NOTICE_KEY, 'true');
    const { rerenderApp } = renderApp([existingGame, newGame], '/new-game');
    const page = await screen.findByText('新ゲーム画面');

    rerenderApp();

    expect(screen.getByText('新ゲーム画面')).toBe(page);
    expect(loadNewGamePage).toHaveBeenCalledTimes(1);
  });

  it('外したゲームは一覧に残らない', () => {
    renderApp([existingGame], '/');

    expect(linkTargets()).toContain('/g1');
    expect(linkTargets()).not.toContain('/new-game');
    expect(findJsonLd('ItemList')?.numberOfItems).toBe(1);
  });

  it('外したゲームはルートにも残らない', async () => {
    localStorage.setItem(NOTICE_KEY, 'true');
    renderApp([existingGame], '/new-game');
    // 遅延読み込みが解決する時間を与えてから、出ていないことを確かめる
    await React.act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByRole('main')).toBeEmptyDOMElement();
    expect(screen.queryByText('新ゲーム画面')).not.toBeInTheDocument();
    expect(loadNewGamePage).not.toHaveBeenCalled();
    expect(document.title).toBe('Game Platform');
  });

  it('サイト紹介の本数が登録表と一致する', async () => {
    renderApp([existingGame, newGame], '/about');

    expect(await screen.findByText('2種類のゲーム')).toBeInTheDocument();
    expect(document.body).toHaveTextContent('Game Platform は 2 種類の無料ブラウザゲーム');
    expect(document.body).toHaveTextContent('幅広いジャンルの 2 種類のゲーム');
    expect(document.body.textContent).not.toMatch(/1[34] ?種類/);
    expect(metaContent('meta[name="description"]')).toContain('2種類の無料ブラウザゲーム');
    expect(JSON.stringify(findJsonLd('FAQPage'))).toContain('現在 2 種類のゲーム');
  });
});
