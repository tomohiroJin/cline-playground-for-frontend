/**
 * 登録表（src/games.ts）から public/ の公開ファイルを生成する
 * 使い方: npm run generate:site（--check を付けると書き込まず、ずれがあれば終了コード 1）
 */
import * as fs from 'fs';
import Module from 'module';
import * as path from 'path';
import {
  renderIndexHtml,
  renderLlmsTxt,
  renderSitemap,
  renderWebManifest,
} from './render-site-files';

const PUBLIC_DIR = path.resolve(__dirname, '../../public');

const RENDERERS = {
  'sitemap.xml': renderSitemap,
  'llms.txt': renderLlmsTxt,
  'index.html': renderIndexHtml,
  'manifest.json': renderWebManifest,
} as const;

type ModuleExtensions = Record<string, (module: { exports: unknown }, filename: string) => void>;

/** マニフェストが import するカード画像を Node で読めるようにする（中身はファイルパス） */
const registerImageLoader = (): void => {
  const { _extensions } = Module as unknown as { _extensions: ModuleExtensions };
  _extensions['.webp'] = (module, filename) => {
    module.exports = filename;
  };
};

const main = async (): Promise<void> => {
  const isCheck = process.argv.includes('--check');
  registerImageLoader();
  const { GAMES } = await import('../../src/games');

  // すべて作り終えてから書く（途中のエラーで一部だけ更新しないため）
  const outdated = Object.entries(RENDERERS).flatMap(([name, render]) => {
    const file = path.join(PUBLIC_DIR, name);
    const current = fs.readFileSync(file, 'utf-8');
    const next = render(current, GAMES);
    return next === current ? [] : [{ name, file, next }];
  });

  if (!isCheck) {
    outdated.forEach(({ file, next }) => fs.writeFileSync(file, next));
    outdated.forEach(({ name }) => console.log(`更新しました: public/${name}`));
    return;
  }
  if (outdated.length > 0) {
    outdated.forEach(({ name }) => console.error(`登録表とずれています: public/${name}`));
    console.error('npm run generate:site を実行してください');
    process.exitCode = 1;
  }
};

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
