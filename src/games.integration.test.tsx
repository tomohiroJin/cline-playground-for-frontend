import React from 'react';
import * as ReactRouterDom from 'react-router-dom';
import * as StyledComponents from 'styled-components';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { GameManifest } from './shared/game-manifest';
// 初回の変換に時間がかかるので、テストの制限時間に入らないようここで済ませる（描画には使わない）
import './App';
import './pages/AboutPage';

const { MemoryRouter } = ReactRouterDom;

// GameListPage で使用する API のモック
// 動きを減らす設定にして、文字送りなどのタイマーが act の外で状態を更新しないようにする
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: jest.fn().mockImplementation((query: string) => ({
    matches: true,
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
 * App・AboutPage・site-seo-data は読み込み時に GAMES を使うため、差し替えごとに読み直す。
 * App が遅延読み込みする AboutPage も先に読み込み、描画後はモジュールの読み込みを待たないようにする
 * （isolateModules だと、抜けた後の遅延読み込みが外側のモジュールを見てしまう）。
 * React などコンテキストを共有するライブラリは二重に読み込まれないよう固定する。
 */
const renderApp = async (games: readonly GameManifest[], path: string) => {
  jest.resetModules();
  jest.doMock('react', () => React);
  jest.doMock('react-router-dom', () => ReactRouterDom);
  jest.doMock('styled-components', () => StyledComponents);
  jest.doMock('./games', () => ({ GAMES: games }));
  const { default: App } = jest.requireActual<typeof import('./App')>('./App');
  jest.requireActual('./pages/AboutPage');

  const ui = () => (
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  );
  // カード画像や遅延読み込みの解決による状態更新まで act の中で済ませる
  const { rerender } = await act(async () => render(ui()));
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

  it('登録表に足したゲームが一覧・本数・ItemList に出る', async () => {
    await renderApp([existingGame, newGame], '/');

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
    await renderApp([existingGame, newGame], '/new-game');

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
    await renderApp([existingGame, newGame], '/new-game');

    expect(await screen.findByText('新ゲーム画面')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  describe('専用フォント', () => {
    const FONT_URL = 'https://fonts.googleapis.com/css2?family=New+Font&display=swap';
    const gameWithFont: GameManifest = { ...newGame, font: 'New+Font' };
    const fontUrls = (): string[] =>
      Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')).map(
        (link) => link.href
      );

    it('manifest に font を書くだけで、注意書きを受諾した後に読み込まれる', async () => {
      await renderApp([existingGame, gameWithFont], '/new-game');
      expect(fontUrls()).toEqual([]);

      fireEvent.click(screen.getByRole('button', { name: 'OK' }));

      expect(await screen.findByText('新ゲーム画面')).toBeInTheDocument();
      expect(fontUrls()).toEqual([FONT_URL]);
    });

    it('末尾にスラッシュが付いた URL でも読み込まれる', async () => {
      await renderApp([existingGame, gameWithFont], '/new-game/');

      expect(await screen.findByText('新ゲーム画面')).toBeInTheDocument();
      expect(fontUrls()).toEqual([FONT_URL]);
    });

    it('font を書いていないゲームでは読み込まれない', async () => {
      localStorage.setItem('game-notice-accepted:/g1', 'true');
      await renderApp([existingGame, gameWithFont], '/g1');

      expect(await screen.findByText('ゲーム1画面')).toBeInTheDocument();
      expect(fontUrls()).toEqual([]);
    });
  });

  it('App を再描画してもゲーム画面を作り直さない', async () => {
    localStorage.setItem(NOTICE_KEY, 'true');
    const { rerenderApp } = await renderApp([existingGame, newGame], '/new-game');
    const page = await screen.findByText('新ゲーム画面');

    rerenderApp();

    expect(screen.getByText('新ゲーム画面')).toBe(page);
    expect(loadNewGamePage).toHaveBeenCalledTimes(1);
  });

  it('外したゲームは一覧に残らない', async () => {
    await renderApp([existingGame], '/');

    expect(linkTargets()).toContain('/g1');
    expect(linkTargets()).not.toContain('/new-game');
    expect(findJsonLd('ItemList')?.numberOfItems).toBe(1);
  });

  it('外したゲームはルートにも残らない', async () => {
    localStorage.setItem(NOTICE_KEY, 'true');
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await renderApp([existingGame], '/new-game');
    const warnings = warn.mock.calls.map(([message]) => String(message).trim());
    warn.mockRestore();

    // 一致するルートが無いことを React Router が知らせる
    expect(new Set(warnings)).toEqual(new Set(['No routes matched location "/new-game"']));
    expect(screen.getByRole('main')).toBeEmptyDOMElement();
    expect(screen.queryByText('新ゲーム画面')).not.toBeInTheDocument();
    expect(loadNewGamePage).not.toHaveBeenCalled();
    expect(document.title).toBe('Game Platform');
  });

  it.each([
    { games: [existingGame, newGame], count: 2 },
    { games: [existingGame], count: 1 },
  ])('サイト紹介の本数が登録表と一致する（$count 本）', async ({ games, count }) => {
    await renderApp(games, '/about');

    expect(await screen.findByText(`${count}種類のゲーム`)).toBeInTheDocument();
    expect(document.body).toHaveTextContent(`Game Platform は ${count} 種類の無料ブラウザゲーム`);
    expect(document.body).toHaveTextContent(`幅広いジャンルの ${count} 種類のゲーム`);
    expect(document.body.textContent).not.toMatch(/1[34] ?種類/);
    expect(metaContent('meta[name="description"]')).toContain(`${count}種類の無料ブラウザゲーム`);
    expect(JSON.stringify(findJsonLd('FAQPage'))).toContain(`現在 ${count} 種類のゲーム`);
  });
});
