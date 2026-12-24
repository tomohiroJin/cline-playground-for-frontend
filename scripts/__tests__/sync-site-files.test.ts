import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { syncSiteFiles } from '../site/sync-site-files';
import type { SiteGame } from '../site/render-site-files';

// 公開ファイルの比較・書き込み（--check を含む）のテスト。public/ の複製に対して行う

const FILE_NAMES = ['sitemap.xml', 'llms.txt', 'index.html', 'manifest.json'];

const GAMES: readonly SiteGame[] = [
  { path: '/new-game', title: '新ゲーム', seoDescription: '説明', lastModified: '2026-03-04' },
];

describe('syncSiteFiles', () => {
  let directory: string;

  const readAll = (): string[] =>
    FILE_NAMES.map((name) => fs.readFileSync(path.join(directory, name), 'utf-8'));

  const sync = (isCheck: boolean): number => syncSiteFiles({ directory, games: GAMES, isCheck });

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-site-'));
    FILE_NAMES.forEach((name) =>
      fs.copyFileSync(path.resolve(__dirname, '../../public', name), path.join(directory, name))
    );
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    fs.rmSync(directory, { recursive: true, force: true });
  });

  it('--check: ずれていると終了コード 1 になり、何も書き込まない', () => {
    const before = readAll();

    expect(sync(true)).toBe(1);

    expect(readAll()).toEqual(before);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('llms.txt'));
    expect(console.error).toHaveBeenCalledWith('npm run generate:site を実行してください');
  });

  it('--check なし: 書き込んで終了コード 0 になり、その後の --check も 0 になる', () => {
    const before = readAll();

    expect(sync(false)).toBe(0);

    const after = readAll();
    after.forEach((content, index) => expect(content).not.toBe(before[index]));
    expect(sync(true)).toBe(0);
    expect(readAll()).toEqual(after);
  });
});
