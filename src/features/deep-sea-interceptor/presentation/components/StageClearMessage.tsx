// ============================================================================
// Deep Sea Interceptor - ステージクリアの表示
// ============================================================================

import React from 'react';

interface StageClearMessageProps {
  /** 加算された得点 */
  bonus: number;
}

/** STAGE CLEAR 表示 */
export default function StageClearMessage({ bonus }: StageClearMessageProps) {
  return (
    <div
      style={{
        position: 'absolute',
        top: '35%',
        left: '50%',
        transform: 'translate(-50%,-50%)',
        textAlign: 'center',
        pointerEvents: 'none',
        zIndex: 50,
      }}
    >
      <div
        style={{
          color: '#6cf',
          fontSize: 36,
          fontWeight: 'bold',
          textShadow: '0 0 22px #4af',
        }}
      >
        STAGE CLEAR
      </div>
      <div style={{ color: '#adf', fontSize: 20, marginTop: 14 }}>
        BONUS: +{bonus}
      </div>
    </div>
  );
}
