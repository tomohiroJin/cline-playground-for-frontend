/**
 * ツリーサービス
 *
 * 文明ツリーのボーナス計算、サマリー表示、難易度ラベルを担当する。
 */
import type { TreeBonus, TreeEffect } from '../types/common';
import type { SaveData } from '../types/save';
import { TREE, TB_DEFAULTS } from '../constants/tree';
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

/** クリア済み難易度をアイコン+名前で返す */
export function bestDiffLabel(save: SaveData): string {
  const marks: string[] = [];
  DIFFS.forEach((d, i) => {
    if (save.best && save.best[i]) marks.push(d.ic + d.n);
  });
  return marks.join(' ');
}
