/**
 * 御札の数値（.docs/hyakki-20261225-01/design.md「御札」）。値は仮のもので、12/30 の判定で調整する。
 */
export const CHARM_RULES = {
  /** 開始時に持っている襟の守りの枚数 */
  collarAtStart: 1,
  /** 襟の守りと、酔ったふりの歌を合わせて持てる数 */
  maxTotal: 2,
  /** 新しい種を何体見覚えるごとに、歌を1回分もらえるか */
  speciesPerSong: 3,
} as const;
