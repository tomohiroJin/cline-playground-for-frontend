/**
 * 灰燼の城壁 - デッキ構成の残り枚数の文言（反復7 画面の寸法・設計書 §4.2）
 *
 * 本人の言葉: 「残り枚数と追加したデッキの数がいまいちわかりにくかった」。
 * 残り枚数はデッキ全体と札ごとの両方。札ごとは `2 / 3`（本人が選んだ形）。
 */
export const deckRemainingText = (count: number, size: number): string => {
  if (count < size) return `あと${size - count}枚`;
  if (count === size) return `${size}枚そろいました`;
  return `${count - size}枚多い`;
};

export const copiesText = (count: number, max: number): string => `${count} / ${max}`;
