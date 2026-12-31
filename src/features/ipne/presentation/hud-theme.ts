/**
 * 画面の部品の色と書体（調査端末の意匠）
 */
import { css } from 'styled-components';

export const HUD = {
  panel: 'rgba(9, 13, 19, 0.82)',
  line: 'rgba(124, 232, 214, 0.28)',
  signal: '#7ce8d6',
  lamp: '#ffb562',
  danger: '#ff5a4a',
  text: '#e9ede9',
  dim: '#8b98a0',
  numeric: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
  serif: "'Hiragino Mincho ProN', 'Yu Mincho', 'Noto Serif JP', 'Noto Serif CJK JP', serif",
} as const;

/** キーボードで遊ぶ広い画面。十字ボタンを出さず、右に端末の欄を取る */
export const DESK = '@media (hover: hover) and (pointer: fine) and (min-width: 900px)';
/** 右の端末の欄の幅 */
export const DESK_SIDE = '15rem';

/** 角を切り落とした端末の枠 */
export const panelFrame = css`
  background: ${HUD.panel};
  border: 1px solid ${HUD.line};
  clip-path: polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 8px 100%, 0 calc(100% - 8px));
`;
