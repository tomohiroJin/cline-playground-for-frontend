/**
 * 絵所の場面を何扇のぶんまで読んだかを localStorage に置く。
 * 図鑑と記録（hyakki-akatsuki:v1）の形は変えず、別のキーに分ける。読めない・書けない環境でも、ゲームは止めない。
 */
import { parseTold } from '../application/edokoro';
import type { EdokoroRepository } from '../application/edokoro';

/** ゲームの保存キー `hyakki-akatsuki:v1` の配下 */
export const EDOKORO_KEY = 'hyakki-akatsuki:v1:edokoro';

export const edokoroStorage: EdokoroRepository = {
  // 壊れた値は、残していないのと同じに扱う（次の save で上書きされる）
  load: () => {
    try {
      return parseTold(JSON.parse(localStorage.getItem(EDOKORO_KEY) ?? 'null'));
    } catch {
      return undefined;
    }
  },
  save: (told) => {
    try {
      localStorage.setItem(EDOKORO_KEY, JSON.stringify({ told }));
    } catch {
      // 保存できない環境（容量切れ、保存の禁止）でも、ゲームは止めない
    }
  },
};
