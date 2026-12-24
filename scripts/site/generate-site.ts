/**
 * 登録表（src/games.ts）から public/ の公開ファイルを生成する
 * 使い方: npm run generate:site（--check を付けると書き込まず、ずれがあれば終了コード 1）
 */
import Module from 'module';
import * as path from 'path';
import { registerCardImageLoader } from '../card-image';
import { syncSiteFiles } from './sync-site-files';

const PUBLIC_DIR = path.resolve(__dirname, '../../public');

/** Node が拡張子ごとの読み方を持つ表。型定義に無いので補う */
type ModuleInternals = { _extensions: Parameters<typeof registerCardImageLoader>[0] };

const main = async (): Promise<void> => {
  const isCheck = process.argv.includes('--check');
  registerCardImageLoader((Module as unknown as ModuleInternals)._extensions);
  const { GAMES } = await import('../../src/games');
  process.exitCode = syncSiteFiles({ directory: PUBLIC_DIR, games: GAMES, isCheck });
};

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
