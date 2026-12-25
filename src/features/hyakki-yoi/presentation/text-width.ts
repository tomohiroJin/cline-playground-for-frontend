/**
 * 文字の幅を、書体に任せずに決めるための見込み。
 * 書体はページを開いたあとに届く。幅を字に任せると、届いた瞬間にボタンや数字の枠の幅が変わり、
 * 中央にそろえた盤面やボタンが横に動いてしまう。そこで、どの書体でも収まる広めの幅を先に取っておく。
 */
import type { LineClue } from '../domain/clues';

/** 全角1字の幅の見込み（em）。和文の書体はほぼ 1em。少し広めに取る */
export const WIDE_CHAR_EM = 1.15;
/** 数字1字の幅の見込み（em）。明朝体・ゴシック体の数字は 0.5〜0.6em ほど */
export const DIGIT_EM = 0.75;
/** 行の数字と数字のあいだ（em）。NonogramBoard の RowNumbers の margin-left と合わせる */
export const CLUE_GAP_EM = 0.4;

/** 全角 chars 字の文字が入るボタンの、最小の幅（CSS の値）。左右の余白と枠線の分を足す */
export const fitWideText = (chars: number, sidePaddingPx: number, borderPx = 2): string =>
  `calc(${(chars * WIDE_CHAR_EM).toFixed(2)}em + ${(sidePaddingPx + borderPx) * 2}px)`;

/** 行の数字1本ぶんの幅の見込み（em）。数字が無い行は「0」を出す */
const getClueWidthEm = (clue: LineClue): number => {
  const numbers = clue.length > 0 ? clue : [0];
  const digits = numbers.reduce((sum, run) => sum + String(run).length, 0);
  return digits * DIGIT_EM + (numbers.length - 1) * CLUE_GAP_EM;
};

/** 行の数字を並べる枠の幅（em）。いちばん長い行に合わせる */
export const getRowClueWidthEm = (rowClues: ReadonlyArray<LineClue>): number =>
  Math.max(0, ...rowClues.map(getClueWidthEm));
