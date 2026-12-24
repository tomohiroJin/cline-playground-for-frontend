/**
 * 公開ファイル（sitemap.xml・llms.txt・index.html・manifest.json）のゲーム部分を作る純粋関数
 * 現在の内容を受け取り、ゲーム部分だけを差し替えて返す。手書きの部分は変えない。
 */

import { SITE_BASE_URL } from '../../src/constants/site-url';

export interface SiteGame {
  readonly path: string;
  readonly title: string;
  readonly seoDescription: string;
  readonly lastModified: string;
}

const FIXED_KEYWORDS = ['ゲーム', 'ブラウザゲーム', '無料'] as const;

/** sitemap のゲーム項目を囲む目印。この間だけを書き換える */
const SITEMAP_START = '<!-- games:start（npm run generate:site が書き換える） -->';
const SITEMAP_END = '<!-- games:end -->';

/**
 * pattern に一致した箇所を差し替える。一致が無ければエラーにする。
 * 置換値は関数で渡し、`$&` などを展開させない。
 */
const replaceRequired = (
  current: string,
  pattern: RegExp,
  replacer: (...groups: string[]) => string,
  target: string
): string => {
  let isFound = false;
  const result = current.replace(pattern, (...groups: string[]) => {
    isFound = true;
    return replacer(...groups);
  });
  if (!isFound) {
    throw new Error(`${target} が見つかりません`);
  }
  return result;
};

// 手書きの「3種類」などを巻き込まないよう、後ろの文言まで含めて一致させる
const replaceGameCount = (current: string, count: number, fileName: string): string =>
  replaceRequired(
    current,
    /\d+種類(?=の無料ブラウザゲーム)/g,
    () => `${count}種類`,
    `${fileName}: ゲームの本数（N種類の無料ブラウザゲーム）`
  );

const escapeAttribute = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const sitemapEntry = (game: SiteGame): string =>
  [
    '  <url>',
    `    <loc>${SITE_BASE_URL}${game.path}</loc>`,
    `    <lastmod>${game.lastModified}</lastmod>`,
    '    <changefreq>monthly</changefreq>',
    '    <priority>0.8</priority>',
    '  </url>',
    '',
  ].join('\n');

/** 目印が1つずつ、開始→終了の順にあることを確かめる */
const assertSitemapMarkers = (current: string): void => {
  for (const marker of [SITEMAP_START, SITEMAP_END]) {
    const count = current.split(marker).length - 1;
    if (count === 0) {
      throw new Error(`sitemap.xml: 目印 ${marker} が見つかりません`);
    }
    if (count > 1) {
      throw new Error(`sitemap.xml: 目印 ${marker} が複数あります`);
    }
  }
  if (current.indexOf(SITEMAP_START) > current.indexOf(SITEMAP_END)) {
    throw new Error('sitemap.xml: 目印の順が逆です（games:start を games:end より前に置く）');
  }
};

export const renderSitemap = (current: string, games: readonly SiteGame[]): string => {
  assertSitemapMarkers(current);
  return replaceRequired(
    current,
    /(<!-- games:start[^\n]*\n)[\s\S]*?( *<!-- games:end -->)/g,
    (_match, start, end) => `${start}${games.map(sitemapEntry).join('')}${end}`,
    'sitemap.xml: 目印の行（目印はそれぞれ単独の行に置く）'
  );
};

/** 一覧の節は丸ごと差し替えるので、手書きの行があれば消さずにエラーにする */
const assertOnlyGameRows = (body: string): void => {
  const handwritten = body.split('\n').find((line) => line.trim() !== '' && !line.startsWith('- ['));
  if (handwritten !== undefined) {
    throw new Error(
      `llms.txt: 「## ゲーム一覧」の節に一覧以外の行があります。節の外へ移してください: ${handwritten}`
    );
  }
};

export const renderLlmsTxt = (current: string, games: readonly SiteGame[]): string => {
  const list = games
    .map((game) => `- [${game.title}](${SITE_BASE_URL}${game.path}): ${game.seoDescription}`)
    .join('\n');
  // 本数を先に直す（差し込んだ説明文の中の「N種類」を書き換えないため）
  return replaceRequired(
    replaceGameCount(current, games.length, 'llms.txt'),
    // 次の見出しまでを丸ごと差し替える（途中の空行で古い行が残らないように）
    /(## ゲーム一覧\n)([\s\S]*?)(?=\n## )/g,
    (_match, heading, body) => {
      assertOnlyGameRows(body);
      const [leading = ''] = /^\n*/.exec(body) ?? [];
      const [trailing = ''] = /\n*$/.exec(body.slice(leading.length)) ?? [];
      return `${heading}${leading}${list}${trailing}`;
    },
    'llms.txt: 「## ゲーム一覧」から次の見出しまで'
  );
};

export const renderIndexHtml = (current: string, games: readonly SiteGame[]): string => {
  const keywords = [...FIXED_KEYWORDS, ...games.map((game) => game.title)]
    .map(escapeAttribute)
    .join(',');
  return replaceRequired(
    replaceGameCount(current, games.length, 'index.html'),
    /(<meta name="keywords" content=")[^"]*(")/g,
    (_match, open, close) => `${open}${keywords}${close}`,
    'index.html: <meta name="keywords">'
  );
};

export const renderWebManifest = (current: string, games: readonly SiteGame[]): string =>
  replaceGameCount(current, games.length, 'manifest.json');
