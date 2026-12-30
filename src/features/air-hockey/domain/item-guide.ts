/**
 * 盤の上の物を「通す／止める」の合図
 *
 * 物はゴールに入った側の人に効果が付く。自分のゴールへ来る物は通し、相手のゴールへ向かう物は止める。
 */
import type { GameConstants } from './constants';
import type { Item } from './types';

export type ItemCue = {
  /** 合図を出すゴール */
  side: 'player' | 'cpu';
  /** receive: 通すと受け取れる / warn: 相手に渡ってしまう */
  kind: 'receive' | 'warn';
  color: string;
  /** ゴールまでの近さ（0〜1。1 でゴール） */
  closeness: number;
  item: Item;
};

/** 相手に渡りそうなときの警告の色 */
const WARN_COLOR = '#ffb020';

const toCue = (item: Item, { CANVAS: { HEIGHT: H } }: GameConstants, isVersus: boolean): ItemCue | null => {
  const halfH = H / 2;
  if (item.vy > 0) {
    if (item.y < halfH) return null;
    return { side: 'player', kind: 'receive', color: item.color, closeness: Math.min(1, (item.y - halfH) / halfH), item };
  }
  if (item.vy === 0) return null;
  // 2人対戦では、上の人にとっても自分のゴールなので、同じ見せ方にする
  if (isVersus) {
    if (item.y > halfH) return null;
    return { side: 'cpu', kind: 'receive', color: item.color, closeness: Math.min(1, (halfH - item.y) / halfH), item };
  }
  return { side: 'cpu', kind: 'warn', color: WARN_COLOR, closeness: Math.max(0, Math.min(1, (H - item.y) / H)), item };
};

/** ゴールごとに、いちばん近い物の合図を返す */
export const getItemCues = (items: readonly Item[], consts: GameConstants, isVersus: boolean): ItemCue[] => {
  const cues = items.map(item => toCue(item, consts, isVersus)).filter(cue => cue !== null);
  return (['cpu', 'player'] as const).flatMap(side => {
    const own = cues.filter(cue => cue.side === side);
    return own.length > 0 ? [own.reduce((best, cue) => (cue.closeness > best.closeness ? cue : best))] : [];
  });
};
