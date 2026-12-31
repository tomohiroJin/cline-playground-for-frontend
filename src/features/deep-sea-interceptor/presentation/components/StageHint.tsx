// ============================================================================
// Deep Sea Interceptor - 面の始まりの説明
// ============================================================================

import React from 'react';

/** この面で気をつけることを、短い間だけ出す。複数の行は、1行ずつ折らずに分ける */
export default function StageHint({ lines }: { lines: readonly string[] }) {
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
      {lines.map((line, index) => (
        <React.Fragment key={line}>
          {index > 0 && <br />}
          {line}
        </React.Fragment>
      ))}
    </div>
  );
}
