/**
 * ツリーサービス
 *
 * 文明ツリーのボーナス計算、サマリー表示、難易度ラベルを担当する。
 */
import type { TreeBonus, TreeEffect, TreeNode } from '../types/common';
import type { SaveData } from '../types/save';
import { TREE, TB_DEFAULTS, TIER_UNLOCK } from '../constants/tree';
import { DIFFS } from '../constants/difficulty';

/** ツリー購入状況からボーナスを集計する */
export function getTB(tree: Record<string, number>): TreeBonus {
  const b: TreeBonus = { ...TB_DEFAULTS };
  for (const id in tree) {
    if (!tree[id]) continue;
    const nd = TREE.find(x => x.id === id);
    if (nd) {
      for (const k of Object.keys(nd.e) as (keyof TreeEffect)[]) {
        const v = nd.e[k];
        if (v !== undefined) b[k] += v;
      }
    }
  }
  return b;
}

/** いま買えるノードか（段が開いていて、前提を持ち、骨が足りる） */
export function canBuyNode(save: SaveData, nd: TreeNode): boolean {
  if (save.tree[nd.id] || save.clears < (TIER_UNLOCK[nd.t] ?? 0)) return false;
  return (!nd.r || !!save.tree[nd.r]) && save.bones >= nd.c;
}

/** いま買えるノードの数 */
export function countBuyableNodes(save: SaveData): number {
  return TREE.filter(nd => canBuyNode(save, nd)).length;
}

/** クリア済み難易度をアイコン+名前で返す */
export function bestDiffLabel(save: SaveData): string {
  const marks: string[] = [];
  DIFFS.forEach((d, i) => {
    if (save.best && save.best[i]) marks.push(d.ic + d.n);
  });
  return marks.join(' ');
}
