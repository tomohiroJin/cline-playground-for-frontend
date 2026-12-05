/**
 * 灰燼の城壁 - 強化した札の印（金の縁と右上の星。反復7・強化の設計書 §5）
 *
 * 札の絵（ArtIcon）と同じ箱に重ねる。絵そのものは基の札のままにし、
 * 縁と星だけで「強化済み」を一目で分かるようにする。盤面の台座（約20px）でも
 * 見えるよう、縁は太く（6 以上）、星は塗りと濃い輪郭で描く。
 * 重ねる側（CardArt の枠・UnitPlate の台座）が位置の基準（position: relative /
 * absolute）を持つこと。
 */
import React from 'react';
import styled from 'styled-components';

/** 金の縁の色 */
export const UPGRADE_GOLD = '#e8c34a';
/** 星の輪郭（金の縁と背景の間で星の形を立たせる） */
const STAR_EDGE = '#6a4a0a';
/** 縁の太さ（viewBox 100 に対して） */
const FRAME_STROKE = 7;

const Overlay = styled.svg`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  overflow: visible;
`;

export const UpgradeMark: React.FC = () => (
  <Overlay viewBox="0 0 100 100" aria-hidden="true" focusable="false" data-testid="upgrade-mark">
    <rect
      x="4"
      y="4"
      width="92"
      height="92"
      rx="12"
      fill="none"
      stroke={UPGRADE_GOLD}
      strokeWidth={FRAME_STROKE}
    />
    {/* 右上の星（中心 82,18・外径 16） */}
    <polygon
      points="82,2 86.7,11.5 97.2,13.1 89.6,20.5 91.4,31 82,26 72.6,31 74.4,20.5 66.8,13.1 77.3,11.5"
      fill={UPGRADE_GOLD}
      stroke={STAR_EDGE}
      strokeWidth={3}
      strokeLinejoin="round"
    />
  </Overlay>
);
