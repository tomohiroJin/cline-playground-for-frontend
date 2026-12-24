/**
 * カード画像として使える形式の定義と、Node での読み込み
 */

/** カード画像の拡張子。公開ファイルの生成と構造の検査が同じ一覧を使う */
export const CARD_IMAGE_EXTENSIONS = ['webp', 'png', 'jpg', 'jpeg', 'svg'] as const;

type ModuleExtensions = Record<string, (module: { exports: unknown }, filename: string) => void>;

/** マニフェストが import するカード画像を Node で読めるようにする（中身はファイルパス） */
export const registerCardImageLoader = (extensions: ModuleExtensions): void =>
  CARD_IMAGE_EXTENSIONS.forEach((extension) => {
    extensions[`.${extension}`] = (module, filename) => {
      module.exports = filename;
    };
  });
