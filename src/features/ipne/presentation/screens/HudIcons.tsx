/**
 * 操作ボタンの図柄（線だけの SVG。色は文字色に従う）
 */
import React from 'react';

const Icon: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">{children}</svg>
);

export const KeyGlyph = () => <Icon><circle cx="8" cy="8" r="4.5" /><path d="M11.5 11.5 20 20M16.5 16.5l2.5-2.5M13.8 13.8l1.8-1.8" /></Icon>;
export const HelpGlyph = () => <Icon><path d="M8.5 9a3.6 3.6 0 1 1 5.4 3.1c-1.2.7-1.9 1.3-1.9 2.7M12 18.6v.1" /></Icon>;
export const PauseGlyph = () => <Icon><path d="M9 6v12M15 6v12" /></Icon>;
export const MapGlyph = () => <Icon><path d="M4 6.5 9.5 4l5 2.5L20 4v13.5L14.5 20l-5-2.5L4 20zM9.5 4v13.5M14.5 6.5V20" /></Icon>;
