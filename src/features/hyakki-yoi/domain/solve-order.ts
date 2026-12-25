/**
 * 解く順番。前の問題を解くと、この並びで次の問題が開く。「次の問題へ」もこの並びで進む。
 * 絵巻の枠の並び（名簿順）とは別に、ここ1か所で決める。
 *
 * 決まり（decisions.md。design.md の品質ゲート6を置き換える）:
 * 盤面の小さい順（10×10 の7問 → 15×15 の5問）。同じ大きさの中では名簿順。
 * 最初が鬼、最後が鵺になる。鵺を写し終えると、12体がそろって結末へ進む。
 * 掃引回数（難易度）は、この並びには使わない。
 * 問題を足したら、solve-order.test.ts が通るように並べ直すこと。
 */
export const SOLVE_ORDER: ReadonlyArray<string> = [
  'oni',
  'onibi',
  'karakasa',
  'biwa',
  'hitotsume',
  'kitsune',
  'nekomata',
  'katawaguruma',
  'rokurokubi',
  'okuriokami',
  'tengu',
  'nue',
];
