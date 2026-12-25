// ============================================================================
// Deep Sea Interceptor - 面の始まりの説明
// ============================================================================

import React from 'react';

/** この面の環境で気をつけることを、短い間だけ出す */
export default function StageHint({ text }: { text: string }) {
  return (
    <div
      style={{
        position: 'absolute',
        top: '50%',
        left: 40,
        right: 40,
        padding: '12px 16px',
        textAlign: 'center',
        fontSize: 28,
        color: '#def',
        background: 'rgba(0,20,40,0.6)',
        borderRadius: 10,
        pointerEvents: 'none',
        zIndex: 50,
      }}
    >
      {text}
    </div>
  );
}
