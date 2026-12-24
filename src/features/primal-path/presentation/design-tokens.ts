/**
 * 原始進化録 - デザイントークン定義
 *
 * CSS 変数として注入するフォントサイズ・スペーシング・カラー・ゲームサイズの定義。
 * 全デバイスでフォント最小 11px を保証する。
 */

const FONT_SIZE = {
  title: 'clamp(22px, 4vw, 28px)',
  subtitle: 'clamp(15px, 2.5vw, 18px)',
  button: '15px',
  body: '14px',
  panel: '13px',
  small: '12px',
  tiny: '11px',
} as const;

const FONT_SIZE_MOBILE = {
  button: '13px',
  body: '13px',
  panel: '12px',
  small: '11px',
  tiny: '11px',
} as const;

const SPACING = {
  screenPad: '14px 20px',
  sectionGap: '14px',
  cardPad: '12px',
  btnPad: '10px 22px',
  btnMinW: '110px',
} as const;

const SPACING_MOBILE = {
  screenPad: '10px 14px',
  sectionGap: '10px',
  cardPad: '8px',
  btnPad: '8px 18px',
} as const;

const COLORS = {
  /* 基本 UI カラー */
  accent: '#f0c040',
  text: '#e0d8c8',
  textMuted: '#908870',
  textDim: '#988070',
  bg: '#12121e',
  bgDeep: '#0a0a12',
  border: '#2a2a3e',
  borderInner: '#262636',

  /* 文明タイプカラー */
  civTech: '#f08050',
  civLife: '#50e090',
  civRit: '#d060ff',
  civBal: '#e0c060',

  /* カテゴリカラー */
  catAtk: '#f08050',
  catHp: '#50e090',
  catDef: '#50c8e8',
  catCrit: '#f0c040',

  /* 機能カラー（ゲーム色彩心理） */
  danger: '#f05050',
  safe: '#50e090',
  info: '#50c8e8',
  reward: '#f0c040',
} as const;

const LINE_HEIGHT = {
  tight: '1.3',
  normal: '1.5',
  relaxed: '1.6',
} as const;

const GAME_SIZE = {
  width: '720px',
  height: '960px',
} as const;

/** CSS 変数名とトークン値のペア型 */
type CssVarEntry = readonly [string, string];

/** エントリ配列から CSS 変数文字列を生成する共通関数 */
function entriesToCss(entries: readonly CssVarEntry[]): string {
  return entries.map(([name, value]) => `${name}: ${value}`).join(';\n') + ';';
}

/** PC デフォルトの CSS 変数エントリ */
const PC_ENTRIES: readonly CssVarEntry[] = [
  ['--fs-title', FONT_SIZE.title],
  ['--fs-subtitle', FONT_SIZE.subtitle],
  ['--fs-button', FONT_SIZE.button],
  ['--fs-body', FONT_SIZE.body],
  ['--fs-panel', FONT_SIZE.panel],
  ['--fs-small', FONT_SIZE.small],
  ['--fs-tiny', FONT_SIZE.tiny],
  ['--sp-screen-pad', SPACING.screenPad],
  ['--sp-section-gap', SPACING.sectionGap],
  ['--sp-card-pad', SPACING.cardPad],
  ['--sp-btn-pad', SPACING.btnPad],
  ['--sp-btn-min-w', SPACING.btnMinW],
  ['--c-accent', COLORS.accent],
  ['--c-text', COLORS.text],
  ['--c-text-muted', COLORS.textMuted],
  ['--c-text-dim', COLORS.textDim],
  ['--c-bg', COLORS.bg],
  ['--c-bg-deep', COLORS.bgDeep],
  ['--c-border', COLORS.border],
  ['--c-border-inner', COLORS.borderInner],
  ['--c-civ-tech', COLORS.civTech],
  ['--c-civ-life', COLORS.civLife],
  ['--c-civ-rit', COLORS.civRit],
  ['--c-civ-bal', COLORS.civBal],
  ['--c-cat-atk', COLORS.catAtk],
  ['--c-cat-hp', COLORS.catHp],
  ['--c-cat-def', COLORS.catDef],
  ['--c-cat-crit', COLORS.catCrit],
  ['--c-danger', COLORS.danger],
  ['--c-safe', COLORS.safe],
  ['--c-info', COLORS.info],
  ['--c-reward', COLORS.reward],
  ['--lh-tight', LINE_HEIGHT.tight],
  ['--lh-normal', LINE_HEIGHT.normal],
  ['--lh-relaxed', LINE_HEIGHT.relaxed],
  ['--game-width', GAME_SIZE.width],
  ['--game-height', GAME_SIZE.height],
];

/** モバイル用 CSS 変数エントリ（上書き分のみ） */
const MOBILE_ENTRIES: readonly CssVarEntry[] = [
  ['--fs-button', FONT_SIZE_MOBILE.button],
  ['--fs-body', FONT_SIZE_MOBILE.body],
  ['--fs-panel', FONT_SIZE_MOBILE.panel],
  ['--fs-small', FONT_SIZE_MOBILE.small],
  ['--fs-tiny', FONT_SIZE_MOBILE.tiny],
  ['--sp-screen-pad', SPACING_MOBILE.screenPad],
  ['--sp-section-gap', SPACING_MOBILE.sectionGap],
  ['--sp-card-pad', SPACING_MOBILE.cardPad],
  ['--sp-btn-pad', SPACING_MOBILE.btnPad],
  ['--game-width', '100vw'],
  ['--game-height', '100vh'],
];

/** PC デフォルトの CSS 変数文字列を生成 */
function generateCssVariables(): string {
  return entriesToCss(PC_ENTRIES);
}

/** モバイル用 CSS 変数文字列を生成（上書き分のみ） */
function generateMobileCssVariables(): string {
  return entriesToCss(MOBILE_ENTRIES);
}

export const DESIGN_TOKENS = {
  fontSize: FONT_SIZE,
  fontSizeMobile: FONT_SIZE_MOBILE,
  spacing: SPACING,
  spacingMobile: SPACING_MOBILE,
  colors: COLORS,
  lineHeight: LINE_HEIGHT,
  gameSize: GAME_SIZE,
  generateCssVariables,
  generateMobileCssVariables,
} as const;
