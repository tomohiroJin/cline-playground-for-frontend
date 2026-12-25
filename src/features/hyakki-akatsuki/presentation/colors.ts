/**
 * 色の値（.docs/hyakki-20261225-01/reference.md の「見た目」）。地は漆黒か黒にし、墨は罫線にだけ使う。
 */
export const COLORS = {
  shikkoku: '#0d0015',
  kuro: '#2b2b2b',
  sumi: '#595857',
  kinari: '#fbfaf5',
  shu: '#eb6101',
  oudo: '#c39143',
} as const;

const toLinear = (channel: number): number => {
  const ratio = channel / 255;
  return ratio <= 0.03928 ? ratio / 12.92 : ((ratio + 0.055) / 1.055) ** 2.4;
};

// WCAG の相対輝度。hex は「#rrggbb」の形で渡す
const relativeLuminance = (hex: string): number => {
  const [red, green, blue] = [1, 3, 5].map((start) => toLinear(parseInt(hex.slice(start, start + 2), 16)));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/** WCAG の明暗比（1〜21） */
export const contrastRatio = (hexA: string, hexB: string): number => {
  const [darker, lighter] = [relativeLuminance(hexA), relativeLuminance(hexB)].sort((a, b) => a - b);
  return (lighter + 0.05) / (darker + 0.05);
};
