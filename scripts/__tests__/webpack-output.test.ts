/**
 * webpack の出力ファイル名のテスト
 *
 * 本番の配信は *.js を1年間・再確認なし（immutable）でキャッシュさせる。
 * 中身が変わっても名前が同じだと、再訪した人に古い JS が残り続けるため、
 * 本番ビルドの JS には必ず内容のハッシュを付ける。
 */
import { execFileSync } from 'child_process';
import * as path from 'path';
import { pathToFileURL } from 'url';

const CONFIG_URL = pathToFileURL(path.resolve(__dirname, '../../webpack.config.mts')).href;

/** webpack と同じく Node に設定ファイルを直接読ませ、指定したモードの出力名を返す */
const readOutput = (mode: string): { filename: string; chunkFilename: string } => {
  const script = `
    const { default: config } = await import(${JSON.stringify(CONFIG_URL)});
    const { filename, chunkFilename } = config.output;
    process.stdout.write(JSON.stringify({ filename, chunkFilename }));
  `;
  const stdout = execFileSync(
    process.execPath,
    ['--input-type=module', '--eval', script, '--', '--mode', mode],
    { encoding: 'utf8' },
  );
  return JSON.parse(stdout);
};

describe('webpack の出力ファイル名', () => {
  it('本番ビルドでは入口の JS にも分割した JS にも内容のハッシュが付く', () => {
    const output = readOutput('production');

    expect(output.filename).toContain('[contenthash]');
    expect(output.chunkFilename).toContain('[contenthash]');
  });

  it('本番ビルドの入口の JS は pre-deploy.sh が数える *.bundle.js に一致する', () => {
    expect(readOutput('production').filename).toMatch(/\.bundle\.js$/);
  });

  it('開発時の入口の JS は固定の名前のまま', () => {
    expect(readOutput('development').filename).toBe('[name].bundle.js');
  });
});
