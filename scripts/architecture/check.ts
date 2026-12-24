/**
 * src/ の依存の規則と未到達ファイルを検査し、例外表（exceptions.json）と照合する
 * 使い方: npm run check:architecture（-- --json で今の違反を出力、-- --prune で解消済みの行を消す）
 */
import * as path from 'path';
import { runCheck } from './run-check';

try {
  process.exitCode = runCheck({
    srcDir: path.resolve(__dirname, '../../src'),
    exceptionsFile: path.join(__dirname, 'exceptions.json'),
    args: process.argv.slice(2),
    log: (message) => console.log(message),
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
