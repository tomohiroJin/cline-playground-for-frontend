/**
 * タイトル画面コンポーネント
 */
import React from 'react';
import { HowToPlay } from '../renderers/HowToPlay';

interface TitleScreenProps {
  readonly hiScore: number;
  readonly isMobile: boolean;
}

/** ロゴの1行分の見た目 */
const logoStyle = (fontSize: number): React.CSSProperties => ({
  fontSize,
  color: '#00eeff',
  textShadow: '0 0 25px #00eeff',
  fontWeight: 'bold',
  letterSpacing: 3,
});

/** タイトル画面（遊び方を含む） */
export const TitleScreen: React.FC<TitleScreenProps> = ({ hiScore, isMobile }) => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      zIndex: 30,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'radial-gradient(ellipse at center, rgba(20,40,80,0.95) 0%, rgba(5,5,20,0.99) 100%)',
    }}
  >
    <div style={{ ...logoStyle(isMobile ? 24 : 28), marginBottom: 6 }}>NON-BRAKE</div>
    <div style={{ ...logoStyle(isMobile ? 20 : 24), marginBottom: 14 }}>DESCENT</div>
    <div style={{ fontSize: isMobile ? 11 : 13, color: '#99bbdd', marginBottom: 16 }}>「止まるために、走り続けろ。」</div>
    <HowToPlay isMobile={isMobile} />
    {!isMobile ? <div style={{ marginTop: 20, fontSize: 16, color: '#44ffaa' }}>PRESS SPACE</div> : undefined}
    {hiScore > 0 ? <div style={{ marginTop: 15, color: '#ffdd44', fontSize: 14 }}>HIGH SCORE: {hiScore}</div> : undefined}
  </div>
);
