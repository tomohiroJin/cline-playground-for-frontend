/**
 * 迷宮の残響 - 探索の進み具合の表示
 *
 * step は「この階層で終えた場面の数」。結果画面では、まだ今の場面の分が足されていない。
 */
import { CFG } from '../domain/constants/config';

/** 番号の付く場面の総数（最後の扉は含まない） */
const TOTAL_SCENES = CFG.MAX_FLOOR * CFG.EVENTS_PER_FLOOR;

/** 前の階層までに終えた場面の数 */
const scenesBefore = (floor: number): number => (floor - 1) * CFG.EVENTS_PER_FLOOR;

/** 今の場面の番号。連鎖や扉の後で場面が延びても、階層の割り当てを超えない */
export const sceneLabel = (floor: number, step: number, isDoor: boolean): string =>
  isDoor ? '最後の扉' : `#${scenesBefore(floor) + Math.min(step + 1, CFG.EVENTS_PER_FLOOR)}/${TOTAL_SCENES}`;

/** 全体進捗（%）。最後の扉も1場面と数えるので、扉の前では100%にならない */
export const computeProgress = (floor: number, step: number): number =>
  (scenesBefore(floor) + Math.min(step, CFG.EVENTS_PER_FLOOR)) / (TOTAL_SCENES + 1) * 100;

/** describeNext の入力 */
interface NextInput {
  readonly floor: number;
  readonly step: number;
  /** 連鎖する場面が続くか */
  readonly chained: boolean;
  /** 近道を見つけたか */
  readonly shortcut: boolean;
}

/** 結果の後に待つもの。何も言えない時（扉に退けられた後）は undefined */
export const describeNext = ({ floor, step, chained, shortcut }: NextInput): string | undefined => {
  if (chained) return '→ 続きの場面へ';
  if (shortcut && floor < CFG.MAX_FLOOR) return `→ 第${Math.min(floor + 2, CFG.MAX_FLOOR)}層へ`;
  const remaining = CFG.EVENTS_PER_FLOOR - (step + 1);
  if (remaining > 0) return `この層 残り${remaining}イベント`;
  if (floor < CFG.MAX_FLOOR) return `→ 第${floor + 1}層へ`;
  // 第5層の近道は下りる先がなく、もう1場面はさむので、扉とは言い切れない
  return remaining === 0 && !shortcut ? '→ 最後の扉へ' : undefined;
};
