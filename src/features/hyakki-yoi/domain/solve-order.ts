/**
 * 解く順番。前の問題を解くと、この並びで次の問題が開く。「次の問題へ」もこの並びで進む。
 * 絵巻の枠の並び（名簿順）とは別に、ここ1か所で決める。
 *
 * 決まり（decisions.md。design.md の品質ゲート6を置き換える）:
 * - 10×10 の7問が先、15×15 の5問が後。10×10 の中は名簿順。
 * - 15×15 は、だんだん手ごわくする（掃引回数 3・5・4・11・7）。いちばん手ごわい片輪車を、鵺の1つ前に置く。
 * - 十体めは狼のまま（幕間「曲がった行」が、狼の絵の裏の話なので）。最初は鬼、最後は鵺。
 * 問題を足したら、solve-order.test.ts が通るように並べ直すこと。
 * 並べ替えたら SOLVE_ORDER_EDITION を上げ、前の並びで開いていた枠が閉じないようにすること。
 */
const SMALL_BOARDS: ReadonlyArray<string> = ['oni', 'onibi', 'karakasa', 'biwa', 'hitotsume', 'kitsune', 'nekomata'];

export const SOLVE_ORDER: ReadonlyArray<string> = [
  ...SMALL_BOARDS,
  'rokurokubi',
  'tengu',
  'okuriokami',
  'katawaguruma',
  'nue',
];

/** 2027-01 までの順番。この順番で開いていた枠を、開いたままにするために使う */
export const FORMER_SOLVE_ORDER: ReadonlyArray<string> = [
  ...SMALL_BOARDS,
  'katawaguruma',
  'rokurokubi',
  'okuriokami',
  'tengu',
  'nue',
];

/** 順番の版。進行と一緒に保存する。前の順番の保存には、この項目が無い */
export const SOLVE_ORDER_EDITION = 2;

/** 保存に書かれた版から、その保存が使っていた前の順番を引く。いまの順番の保存なら無い */
export const findFormerOrder = (edition: number | undefined): ReadonlyArray<string> | undefined =>
  edition === SOLVE_ORDER_EDITION ? undefined : FORMER_SOLVE_ORDER;
