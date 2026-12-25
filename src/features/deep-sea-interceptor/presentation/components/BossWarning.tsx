// ============================================================================
// Deep Sea Interceptor - ボス出現の警告
// ============================================================================

import React from 'react';

interface BossWarningProps {
  bossName: string;
  /** 警告が出てからの時間（ミリ秒）。ボスの名前は少し遅れて出る */
  elapsed: number;
}

/** WARNING 表示 */
export default function BossWarning({ bossName, elapsed }: BossWarningProps) {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 50,
      }}
    >
      <div
        style={{
          color: '#f44',
          fontSize: 56,
          fontWeight: 'bold',
          textShadow: '0 0 40px #f00, 0 0 80px #f00',
          animation: 'warningPulse 0.5s ease-in-out infinite',
          letterSpacing: 8,
        }}
      >
        ⚠ WARNING ⚠
      </div>
      {/* ボス名表示 */}
      <div
        style={{
          color: '#fc0',
          fontSize: 28,
          fontWeight: 'bold',
          textShadow: '0 0 20px #fa0',
          marginTop: 20,
          opacity: elapsed > 500 ? 1 : 0,
          transition: 'opacity 0.5s ease-in',
        }}
      >
        {bossName}
      </div>
      {/* 画面端の赤い点滅エフェクト */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          border: '8px solid rgba(255,0,0,0.4)',
          pointerEvents: 'none',
          animation: 'warningBorder 0.5s ease-in-out infinite',
        }}
      />
      {/* 上下の赤いグラデーション */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 80,
          background: 'linear-gradient(180deg, rgba(255,0,0,0.3), transparent)',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 80,
          background: 'linear-gradient(0deg, rgba(255,0,0,0.3), transparent)',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}
