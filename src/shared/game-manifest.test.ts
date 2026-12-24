import { findGameById, findGameByPath, type GameManifest } from './game-manifest';

const createGame = (id: string, path: string): GameManifest => ({
  id,
  path,
  title: id,
  cardDescription: 'カード説明',
  seoDescription: '検索用説明',
  cardImage: 'image.webp',
  notice: { hasAudio: false, hasFlashing: false, recommendedDevice: 'both' },
  lastModified: '2026-01-01',
  loadPage: () => Promise.resolve({ default: () => null }),
});

const games = [createGame('alpha', '/alpha'), createGame('beta', '/beta-path')];

describe('findGameByPath', () => {
  it('パスが一致するゲームを返す', () => {
    expect(findGameByPath(games, '/beta-path')).toBe(games[1]);
  });

  it('一致するゲームが無ければ undefined を返す', () => {
    expect(findGameByPath(games, '/about')).toBeUndefined();
  });
});

describe('findGameById', () => {
  it('id が一致するゲームを返す', () => {
    expect(findGameById(games, 'alpha')).toBe(games[0]);
  });

  it('一致するゲームが無ければ undefined を返す', () => {
    expect(findGameById(games, 'gamma')).toBeUndefined();
  });
});
