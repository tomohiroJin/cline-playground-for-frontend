/**
 * 難易度ごとの基準（目安の手数と時間）
 *
 * 手数は「上の行から順に、1枚ずつ最短で運んでそろえる」素直な解き方で、
 * このリポジトリのシャッフル結果を解いたときの平均に近い丸めた値（2026-12-26 に測定）。
 * 最短手数ではないので、うまく解けば下回れる。
 * 時間は1手およそ1.5秒の想定（小さい盤面は考える時間を足す）。測った値ではない。
 */
import { Division } from '../puzzle/value-objects/division';

/** 難易度の基準 */
export interface DivisionStandard {
  /** 目安の手数 */
  readonly moves: number;
  /** 目安の時間（秒） */
  readonly seconds: number;
}

const DIVISION_STANDARDS: Record<Division, DivisionStandard> = {
  2: { moves: 6, seconds: 15 },
  3: { moves: 40, seconds: 60 },
  4: { moves: 100, seconds: 150 },
  5: { moves: 175, seconds: 270 },
  6: { moves: 280, seconds: 420 },
  8: { moves: 600, seconds: 900 },
  10: { moves: 1050, seconds: 1500 },
  16: { moves: 2900, seconds: 4200 },
  32: { moves: 13500, seconds: 19800 },
};

/** 分割数の基準を取得する（決まっていない分割数では 4×4 の基準） */
export const getDivisionStandard = (division: number): DivisionStandard =>
  (DIVISION_STANDARDS as Record<number, DivisionStandard>)[division] ?? DIVISION_STANDARDS[4];
