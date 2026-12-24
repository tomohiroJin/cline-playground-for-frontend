import * as fs from 'fs';
import * as path from 'path';
import {
  renderIndexHtml,
  renderLlmsTxt,
  renderSitemap,
  renderWebManifest,
  type SiteGame,
} from '../site/render-site-files';

// 公開ファイル生成（純粋関数）のテスト。入力には実際の public/ のファイルを使う

const BASE_URL = 'https://play.niku9.click';

const readPublic = (name: string): string =>
  fs.readFileSync(path.resolve(__dirname, '../../public', name), 'utf-8');

const GAMES: readonly SiteGame[] = [
  { path: '/a', title: 'A & B "C" $&', seoDescription: '説明A $&', lastModified: '2026-01-02' },
  { path: '/new-game', title: '新ゲーム', seoDescription: '説明B', lastModified: '2026-03-04' },
];

const RENDERERS = [
  ['renderSitemap', renderSitemap, 'sitemap.xml'],
  ['renderLlmsTxt', renderLlmsTxt, 'llms.txt'],
  ['renderIndexHtml', renderIndexHtml, 'index.html'],
  ['renderWebManifest', renderWebManifest, 'manifest.json'],
] as const;

/** sitemap の <url> 要素を取り出す */
const urlBlocks = (xml: string): string[] => xml.match(/<url>[\s\S]*?<\/url>/g) ?? [];

const locOf = (block: string): string => /<loc>([^<]*)<\/loc>/.exec(block)?.[1] ?? '';

describe('renderSitemap', () => {
  const current = readPublic('sitemap.xml');
  const result = renderSitemap(current, GAMES);

  it('sitemap: ゲームの URL を差し替え、トップと情報ページ4件の項目は変えない', () => {
    const paths = ['/', '/a', '/new-game', '/about', '/privacy-policy', '/terms', '/contact'];
    expect(urlBlocks(result).map(locOf)).toEqual(paths.map((p) => `${BASE_URL}${p}`));

    const isStatic = (block: string): boolean => !block.includes('<priority>0.8</priority>');
    expect(urlBlocks(result).filter(isStatic)).toEqual(urlBlocks(current).filter(isStatic));
  });

  it('sitemap: ゲームの項目は lastModified・monthly・0.8 になる', () => {
    expect(result).toContain(
      [
        '  <url>',
        `    <loc>${BASE_URL}/new-game</loc>`,
        '    <lastmod>2026-03-04</lastmod>',
        '    <changefreq>monthly</changefreq>',
        '    <priority>0.8</priority>',
        '  </url>',
        '',
      ].join('\n')
    );
  });

  it('sitemap: ゲームの項目が離れた場所にもあるとエラーになる', () => {
    const [, firstGame] = urlBlocks(current);
    const scattered = current.replace('</urlset>', `  ${firstGame}\n</urlset>`);
    expect(() => renderSitemap(scattered, GAMES)).toThrow(/sitemap\.xml/);
  });
});

describe('renderLlmsTxt', () => {
  const current = readPublic('llms.txt');
  const result = renderLlmsTxt(current, GAMES);

  it('llms.txt: 一覧が「- [title](url): seoDescription」になり、本数が 2種類 になる', () => {
    const section = /## ゲーム一覧\n\n([\s\S]*?)\n## /.exec(result)?.[1];
    expect(section).toBe(
      `- [A & B "C" $&](${BASE_URL}/a): 説明A $&\n- [新ゲーム](${BASE_URL}/new-game): 説明B\n`
    );
    expect(result).toContain('> 2種類の無料ブラウザゲーム');
  });

  it('llms.txt: 一覧と本数の外は変わらない', () => {
    const outside = (text: string): string =>
      text.replace(/(## ゲーム一覧\n\n)[\s\S]*?(\n## )/, '$1$2').replace(/\d+種類/g, 'N種類');
    expect(outside(result)).toBe(outside(current));
  });
});

describe('renderIndexHtml', () => {
  const current = readPublic('index.html');
  const result = renderIndexHtml(current, GAMES);

  it('index.html: 「N種類」がすべて 2種類 になり、keywords は固定の3語とゲーム名になる', () => {
    const counts = result.match(/\d+種類/g) ?? [];
    expect(counts).toHaveLength(current.match(/\d+種類/g)?.length ?? 0);
    expect(new Set(counts)).toEqual(new Set(['2種類']));
    expect(result).toContain(
      '<meta name="keywords" content="ゲーム,ブラウザゲーム,無料,A &amp; B &quot;C&quot; $&amp;,新ゲーム">'
    );
  });

  it('index.html: keywords と本数の外は変わらない', () => {
    const outside = (text: string): string =>
      text.replace(/<meta name="keywords"[^\n]*/, '').replace(/\d+種類/g, 'N種類');
    expect(outside(result)).toBe(outside(current));
  });

  it('index.html: 属性の中の < はエスケープする', () => {
    const escaped = renderIndexHtml(current, [{ ...GAMES[1], title: '<新>' }]);
    expect(escaped).toContain('無料,&lt;新>">');
  });
});

describe('renderWebManifest', () => {
  const current = readPublic('manifest.json');

  it('manifest.json: 説明の本数だけが変わり、JSON として読める', () => {
    const result = renderWebManifest(current, GAMES);
    expect(result).toBe(current.replace(/\d+種類/, '2種類'));
    expect(JSON.parse(result).description).toMatch(/^2種類の/);
  });
});

describe('共通の性質', () => {
  it.each(RENDERERS)('%s: 2回かけても結果が変わらない', (_name, render, file) => {
    const once = render(readPublic(file), GAMES);
    expect(render(once, GAMES)).toBe(once);
  });

  it.each(RENDERERS)('%s: 置換先が無いとエラーになる', (_name, render, file) => {
    expect(() => render('', GAMES)).toThrow(/見つかりません/);
    expect(() => render('', GAMES)).toThrow(file);
  });

  it.each([
    ['llms.txt の一覧', renderLlmsTxt, '13種類', /ゲーム一覧/],
    ['index.html の keywords', renderIndexHtml, '13種類', /keywords/],
  ] as const)('本数があっても %s が無いとエラーになる', (_name, render, current, message) => {
    expect(() => render(current, GAMES)).toThrow(message);
  });
});
