/**
 * 公開ファイル（sitemap.xml・llms.txt・index.html・manifest.json）のゲーム部分を作る純粋関数
 * 現在の内容を受け取り、ゲーム部分だけを差し替えて返す。手書きの部分は変えない。
 */

export interface SiteGame {
  readonly path: string;
  readonly title: string;
  readonly seoDescription: string;
  readonly lastModified: string;
}

// src/constants/site-seo-data.ts は登録表を読み込むため、そこからは import しない
const SITE_BASE_URL = 'https://play.niku9.click';

const FIXED_KEYWORDS = ['ゲーム', 'ブラウザゲーム', '無料'] as const;

/** sitemap のゲーム項目。手書きの項目とは priority で区別する */
const GAME_PRIORITY = '0.8';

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

const replaceGameCount = (current: string, count: number, fileName: string): string =>
  replaceRequired(current, /\d+種類/g, () => `${count}種類`, `${fileName}: ゲームの本数（N種類）`);

const escapeAttribute = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const sitemapEntry = (game: SiteGame): string =>
  [
    '  <url>',
    `    <loc>${SITE_BASE_URL}${game.path}</loc>`,
    `    <lastmod>${game.lastModified}</lastmod>`,
    '    <changefreq>monthly</changefreq>',
    `    <priority>${GAME_PRIORITY}</priority>`,
    '  </url>',
    '',
  ].join('\n');

export const renderSitemap = (current: string, games: readonly SiteGame[]): string => {
  // </url> をまたがずにゲームの priority を含む項目が、連続している範囲
  const gameEntries = new RegExp(
    `(?: *<url>(?:(?!</url>)[\\s\\S])*?<priority>${GAME_PRIORITY}</priority>\\s*</url>\\n)+`,
    'g'
  );
  if ((current.match(gameEntries)?.length ?? 0) > 1) {
    throw new Error('sitemap.xml: ゲームの項目が離れた場所にあります。1か所にまとめてください');
  }
  return replaceRequired(
    current,
    gameEntries,
    () => games.map(sitemapEntry).join(''),
    'sitemap.xml: ゲームの <url> 項目'
  );
};

export const renderLlmsTxt = (current: string, games: readonly SiteGame[]): string => {
  const list = games
    .map((game) => `- [${game.title}](${SITE_BASE_URL}${game.path}): ${game.seoDescription}\n`)
    .join('');
  // 本数を先に直す（差し込んだ説明文の中の「N種類」を書き換えないため）
  return replaceRequired(
    replaceGameCount(current, games.length, 'llms.txt'),
    /(## ゲーム一覧\n\n)(?:- .*\n)+/g,
    (_match, heading) => `${heading}${list}`,
    'llms.txt: 「## ゲーム一覧」の一覧'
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
