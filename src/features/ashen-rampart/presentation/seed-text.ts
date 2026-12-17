/**
 * 灰燼の城壁 - URL の ?seed= の文字列を数にする（反復8）
 *
 * プレビューと開始（onStart）の両方がこれを使う。`Number.parseInt` の寛容な解釈
 * （"12abc" → 12）だと、プレビューは案内文なのに開始は 12 で始まる、といったずれが生まれる。
 */
export const parseSeedText = (text: string): number | undefined =>
  /^\d+$/.test(text) ? Number(text) : undefined;
