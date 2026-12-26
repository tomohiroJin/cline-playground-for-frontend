import React from 'react';
import { HowToPlay } from './HowToPlay';
import { OverlayButton } from './OverlayButton';

interface PauseOverlayProps {
  readonly isMobile: boolean;
  readonly onResume: () => void;
  readonly onQuit: () => void;
}

/** ポーズ中の画面 */
export const PauseOverlay: React.FC<PauseOverlayProps> = ({ isMobile, onResume, onQuit }) => (
  <div
    role="dialog"
    aria-label="ポーズ中"
    style={{
      position: 'absolute',
      inset: 0,
      zIndex: 30,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 16,
      background: 'rgba(0,5,20,0.88)',
    }}
  >
    <div style={{ fontSize: 28, fontWeight: 'bold', color: '#00eeff', letterSpacing: 3 }}>PAUSE</div>
    <HowToPlay isMobile={isMobile} />
    <div style={{ display: 'flex', gap: 10 }}>
      <OverlayButton onClick={onResume}>{isMobile ? '' : 'P: '}再開</OverlayButton>
      <OverlayButton onClick={onQuit}>{isMobile ? '' : 'T: '}タイトルへ</OverlayButton>
    </div>
  </div>
);

/** 遊んでいる間に出すポーズのボタン */
export const PauseButton: React.FC<{ onPause: () => void }> = ({ onPause }) => (
  <button
    type="button"
    aria-label="ポーズ"
    onClick={onPause}
    style={{
      position: 'absolute',
      right: 8,
      bottom: 8,
      zIndex: 20,
      width: 44,
      height: 44,
      background: 'rgba(0,20,40,0.6)',
      border: '1px solid rgba(0,200,255,0.5)',
      borderRadius: 8,
      color: '#cceeff',
      fontSize: 14,
      fontWeight: 'bold',
      cursor: 'pointer',
    }}
  >
    II
  </button>
);
