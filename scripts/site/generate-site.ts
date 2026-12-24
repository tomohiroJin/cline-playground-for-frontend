/**
 * 登録表（src/games.ts）から public/ の公開ファイルを生成する
 * 使い方: npm run generate:site（--check を付けると書き込まず、ずれがあれば終了コード 1）
 */
import Module from 'module';
import * as path from 'path';
import { syncSiteFiles } from './sync-site-files';

const PUBLIC_DIR = path.resolve(__dirname, '../../public');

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
  process.exitCode = syncSiteFiles({ directory: PUBLIC_DIR, games: GAMES, isCheck });
};

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
