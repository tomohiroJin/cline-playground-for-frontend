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

/** 幅の広い盤面を幅の狭い画面で出すときの、数字1字の幅の見込み（em） */
export const COMPACT_DIGIT_EM = 0.7;
/** 同じく、数字のあいだ（em）。「1 1」と「11」を見分けられるように、入るだけ空ける */
export const COMPACT_CLUE_GAP_EM = 0.6;
/** 数字がこの個数以上の行だけは、余りが無いので詰める */
export const CROWDED_CLUE_COUNT = 5;
export const CROWDED_CLUE_GAP_EM = 0.3;
/** 「！」を重ねるために、左に足しておく余り（em） */
const COMPACT_SIGN_EM = 0.8;
/** 詰めた枠の幅の上限（em）。数字5個ぶん。幅 390px に、22px のマス15個と並べて収まる */
const COMPACT_MAX_WIDTH_EM = COMPACT_DIGIT_EM * CROWDED_CLUE_COUNT + CROWDED_CLUE_GAP_EM * (CROWDED_CLUE_COUNT - 1);

/** 行の数字1本ぶんの幅の見込み（em）。数字が無い行は「0」を出す */
const getClueWidthEm = (clue: LineClue, digitEm: number, gapEm: number): number => {
  const numbers = clue.length > 0 ? clue : [0];
  const digits = numbers.reduce((sum, run) => sum + String(run).length, 0);
  return digits * digitEm + (numbers.length - 1) * gapEm;
};

/** 行の数字を並べる枠の幅（em）。いちばん長い行に合わせる */
export const getRowClueWidthEm = (rowClues: ReadonlyArray<LineClue>): number =>
  Math.max(0, ...rowClues.map((clue) => getClueWidthEm(clue, DIGIT_EM, CLUE_GAP_EM)));

/** 幅の広い盤面を幅の狭い画面で出すときの、行の数字の枠の幅（em）。「！」の余りは、上限の中でだけ足す */
export const getCompactRowClueWidthEm = (rowClues: ReadonlyArray<LineClue>): number => {
  const needed = Math.max(
    0,
    ...rowClues.map((clue) =>
      getClueWidthEm(clue, COMPACT_DIGIT_EM, clue.length >= CROWDED_CLUE_COUNT ? CROWDED_CLUE_GAP_EM : COMPACT_CLUE_GAP_EM),
    ),
  );
  return Math.max(needed, Math.min(needed + COMPACT_SIGN_EM, COMPACT_MAX_WIDTH_EM));
};
