/**
 * Canvas 2D コンテキスト用のフォント指定を一元化
 *
 * DOM 側の --font-family-body（Inter + Noto Sans JP）と揃え、
 * 絵文字の OS 間差も吸収する。
 */

/**
 * DOM 本文と統一する汎用フォントスタック
 * renderer.ts のスケール対応（`${Math.round(N*s)}px`）用に export する
 */
export const FONT_STACK_BODY =
  `'Inter', 'Noto Sans JP', system-ui, -apple-system, 'Segoe UI', 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif`;

/** DOM 見出しと統一するフォントスタック（Orbitron） */
export const FONT_STACK_HEADING =
  `'Orbitron', 'Inter', 'Noto Sans JP', system-ui, 'Segoe UI', 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif`;

export const CANVAS_FONTS = {
  /** ゲームパッドトースト */
  toast: `bold 14px ${FONT_STACK_BODY}`,
  /** PerfProbe 等デバッグオーバーレイ（等幅モノスペース） */
  debugInfo: `11px 'JetBrains Mono', 'Fira Code', monospace`,
} as const;
