import React from 'react';

/** 画面のタップ（開始・再挑戦）とは別の操作をするボタン */
export const OverlayButton: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <button
    type="button"
    onClick={event => {
      event.stopPropagation();
      onClick();
    }}
    style={{
      padding: '10px 14px',
      minHeight: 44,
      background: 'rgba(0,150,200,0.2)',
      border: '1px solid rgba(0,200,255,0.5)',
      borderRadius: 8,
      color: '#cceeff',
      fontFamily: 'inherit',
      fontSize: 13,
      cursor: 'pointer',
    }}
  >
    {children}
  </button>
);
