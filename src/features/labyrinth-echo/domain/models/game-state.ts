/**
 * 迷宮の残響 - 死因とログエントリーの型定義
 */
/** 死因 */
export type DeathCause = '体力消耗' | '精神崩壊';

/**
 * ログエントリー定義
 *
 * 1ラン中に大量に蓄積されるため、プロパティ名はデータサイズ削減を目的に短縮形。
 */
export interface LogEntry {
  /** floor — フロア番号 */
  readonly fl: number;
  /** ステップ番号 */
  readonly step: number;
  /** choice — 選択した選択肢のテキスト */
  readonly ch: string;
  /** HP変化量 */
  readonly hp: number;
  /** MN(精神力)変化量 */
  readonly mn: number;
  /** INF(情報値)変化量 */
  readonly inf: number;
  /** フラグ文字列（"add:負傷" | "chain:xxx" 等） */
  readonly flag?: string;
}
