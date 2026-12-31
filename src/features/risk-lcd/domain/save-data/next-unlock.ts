import type { SaveData, ShopItem } from '../types';
import { SHP } from '../game-config';

/** 次に買う物の目安。lack は足りない PT（買えるなら 0） */
export interface NextUnlock {
  name: string;
  lack: number;
}

const isOwned = (data: Pick<SaveData, 'sty' | 'ui'>, item: ShopItem) =>
  (item.tp === 's' ? data.sty : data.ui).includes(item.id);

/** まだ持っていない品のうち、一番安い物を返す。全部持っていれば undefined */
export function findNextUnlock(data: Pick<SaveData, 'pts' | 'sty' | 'ui'>): NextUnlock | undefined {
  const [item] = SHP.filter(i => !isOwned(data, i)).sort((a, b) => a.co - b.co);
  return item && { name: item.nm, lack: Math.max(0, item.co - data.pts) };
}
