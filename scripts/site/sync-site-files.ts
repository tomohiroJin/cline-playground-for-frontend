/**
 * 公開ファイルを読み、生成結果と比べて、書き込む（--check では報告だけする）
 */
import * as fs from 'fs';
import * as path from 'path';
import {
  renderIndexHtml,
  renderLlmsTxt,
  renderSitemap,
  renderWebManifest,
  type SiteGame,
} from './render-site-files';

const RENDERERS = {
  'sitemap.xml': renderSitemap,
  'llms.txt': renderLlmsTxt,
  'index.html': renderIndexHtml,
  'manifest.json': renderWebManifest,
} as const;

interface SyncOptions {
  /** 公開ファイルのあるディレクトリ */
  readonly directory: string;
  readonly games: readonly SiteGame[];
  /** true なら書き込まない */
  readonly isCheck: boolean;
}

/** 戻り値は終了コード（--check でずれがあれば 1） */
export const syncSiteFiles = ({ directory, games, isCheck }: SyncOptions): number => {
  // すべて作り終えてから書く（途中のエラーで一部だけ更新しないため）
  const outdated = Object.entries(RENDERERS).flatMap(([name, render]) => {
    const file = path.join(directory, name);
    const current = fs.readFileSync(file, 'utf-8');
    const next = render(current, games);
    return next === current ? [] : [{ name, file, next }];
  });

  if (!isCheck) {
    outdated.forEach(({ file, next }) => fs.writeFileSync(file, next));
    outdated.forEach(({ name }) => console.log(`更新しました: public/${name}`));
    return 0;
  }
  if (outdated.length === 0) {
    return 0;
  }
  outdated.forEach(({ name }) => console.error(`登録表とずれています: public/${name}`));
  console.error('npm run generate:site を実行してください');
  return 1;
};
