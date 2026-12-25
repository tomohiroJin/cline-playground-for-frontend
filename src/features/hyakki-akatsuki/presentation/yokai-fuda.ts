import type { YokaiId } from '../domain/yokai';

/** 札に書く漢字一文字 */
export const YOKAI_FUDA: Readonly<Record<YokaiId, string>> = {
  oni: '鬼',
  hi: '火',
  kasa: '傘',
  biwa: '琵',
  wa: '輪',
  me: '目',
  kubi: '首',
  kitsune: '狐',
  neko: '猫',
  okami: '狼',
  ten: '天',
  nue: '鵺',
};

export const MINCHO = '"Shippori Mincho", "Noto Serif JP", "Yu Mincho", "Hiragino Mincho ProN", serif';
