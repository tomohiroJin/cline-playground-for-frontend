import * as fs from 'fs';
import * as path from 'path';
import {
  renderIndexHtml,
  renderLlmsTxt,
  renderSitemap,
  renderWebManifest,
  type SiteGame,
} from '../site/render-site-files';
import { SITE_BASE_URL } from '../../src/constants/site-url';

// 公開ファイル生成（純粋関数）のテスト。入力には実際の public/ のファイルを使う

const BASE_URL = 'https://play.niku9.click';
const START = '<!-- games:start（npm run generate:site が書き換える） -->';
const END = '<!-- games:end -->';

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

  it('sitemap: 目印の外にある手書きの priority 0.8 の項目は残る', () => {
    const entry = (name: string): string =>
      `  <url>\n    <loc>${BASE_URL}/${name}</loc>\n    <priority>0.8</priority>\n  </url>\n`;
    const edited = current
      .replace(`  ${START}`, () => `${entry('before')}  ${START}`)
      .replace(`${END}\n`, () => `${END}\n${entry('after')}`);

    const locs = urlBlocks(renderSitemap(edited, GAMES)).map(locOf);

    expect(locs.slice(0, 6)).toEqual(
      ['/', '/before', '/a', '/new-game', '/after', '/about'].map((p) => `${BASE_URL}${p}`)
    );
  });

  it.each([
    ['開始の目印が無い', (xml: string) => xml.replace(START, ''), /見つかりません/],
    ['終了の目印が無い', (xml: string) => xml.replace(END, ''), /見つかりません/],
    ['開始の目印が2つある', (xml: string) => xml.replace(START, `${START}\n${START}`), /複数/],
    ['終了の目印が2つある', (xml: string) => xml.replace(END, `${END}\n${END}`), /複数/],
    [
      '目印の順が逆',
      (xml: string) => xml.replace(START, 'TMP').replace(END, START).replace('TMP', END),
      /順/,
    ],
  ])('sitemap: %s とエラーになる', (_name, breakMarkers, message) => {
    expect(() => renderSitemap(breakMarkers(current), GAMES)).toThrow(message);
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

  it('llms.txt: 一覧の途中に空行があっても、古い行を残さず空行の配置を保つ', () => {
    const split = current.replace('\n- [Air Hockey]', '\n\n- [Air Hockey]');
    expect(split).not.toBe(current);
    expect(renderLlmsTxt(split, GAMES)).toBe(result);
    expect(result).toContain(`## ゲーム一覧\n\n- [A`);
    expect(result).toContain('説明B\n\n## サイト情報');
  });

  it.each([
    ['注記', '> 注: 一部のゲームは音が出ます', '\n- [Air Hockey]'],
    ['小見出し', '### 新作', '\n- [Air Hockey]'],
    ['一覧の前の説明文', '遊べるゲームは次のとおりです。', '\n- [Picture Puzzle]'],
  ])('llms.txt: 一覧の節に手書きの%sがあると、消さずにその行を示してエラーにする', (_name, line, before) => {
    const edited = current.replace(before, () => `\n${line}${before}`);
    expect(edited).not.toBe(current);
    expect(() => renderLlmsTxt(edited, GAMES)).toThrow(`llms.txt: `);
    expect(() => renderLlmsTxt(edited, GAMES)).toThrow(line);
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

  it('index.html: 「N種類の無料ブラウザゲーム」がすべて 2種類 になり、keywords は固定の3語とゲーム名になる', () => {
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
  it.each([
    ['index.html', renderIndexHtml, '</noscript>'],
    ['llms.txt', renderLlmsTxt, '## 技術仕様'],
    ['manifest.json', renderWebManifest, '"start_url"'],
  ] as const)('%s: 無関係な「3種類」は変えない', (file, render, anchor) => {
    const current = readPublic(file).replace(anchor, () => `難易度は3種類 ${anchor}`);
    expect(render(current, GAMES)).toContain('難易度は3種類');
  });

  it('ベース URL はサイト本体と同じ定数を使う', () => {
    expect(SITE_BASE_URL).toBe(BASE_URL);
  });

  it.each(RENDERERS)('%s: 2回かけても結果が変わらない', (_name, render, file) => {
    const once = render(readPublic(file), GAMES);
    expect(render(once, GAMES)).toBe(once);
  });

  it.each(RENDERERS)('%s: 置換先が無いとエラーになる', (_name, render, file) => {
    expect(() => render('', GAMES)).toThrow(/見つかりません/);
    expect(() => render('', GAMES)).toThrow(file);
  });

  it.each([
    ['llms.txt の一覧', renderLlmsTxt, '13種類の無料ブラウザゲーム', /ゲーム一覧/],
    ['index.html の keywords', renderIndexHtml, '13種類の無料ブラウザゲーム', /keywords/],
  ] as const)('本数があっても %s が無いとエラーになる', (_name, render, current, message) => {
    expect(() => render(current, GAMES)).toThrow(message);
  });
});
