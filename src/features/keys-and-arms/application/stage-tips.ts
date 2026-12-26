/**
 * KEYS & ARMS — ステージの要点と、周ごとの予告（切替画面に1行だけ出す）
 */
export const STAGE_TIPS = {
  cave: 'STAY OUT OF ROOMS THAT SHOW "!"',
  prairie: 'COMBO 4 = SWEEP.  ONLY 3 GUARDS.',
  castle: '\u2191 SHIELDS A GEM.  \u2193 COUNTERS AN ARM.',
} as const;

/** その周で初めて出る要素の予告（無ければ空文字） */
export function loopTip(loop: number): string {
  if (loop === 2) return 'THE CAVE KEYS HAVE MOVED!';
  if (loop === 4) return 'NEW FOE: ARMOR.  HIT IT TWICE!';
  return '';
}
