import type { YokaiId } from '../domain/yokai';

/** 札に書く漢字一文字 */
export const YOKAI_FUDA: Readonly<Record<YokaiId, string>> = {
  oni: '鬼',
  kasa: '傘',
  me: '目',
  kitsune: '狐',
};

export const MINCHO = '"Shippori Mincho", "Noto Serif JP", "Yu Mincho", "Hiragino Mincho ProN", serif';
