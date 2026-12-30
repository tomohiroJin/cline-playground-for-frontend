// 撃つ前の見通しコンポーネント

import React from 'react';
import type { ShotPreview } from '../../domain/types';
import { ShotLanding, ShotTarget } from '../FalldownShooterPage.styles';

interface ShotPreviewViewProps {
  preview: ShotPreview;
  size: number;
}

/** 次に当たるマスの枠と、そのマスが落ちる先の影。ラインが揃うときは影が金色になり ★ が付く */
export const ShotPreviewView: React.FC<ShotPreviewViewProps> = ({ preview, size }) => {
  const { target, drop, clearsLine } = preview;
  const place = (x: number, y: number) => ({ left: x * size, top: y * size, width: size - 1, height: size - 1 });
  return (
    <div aria-hidden="true">
      <ShotTarget data-testid="shot-target" style={place(target.x, target.y)} />
      {drop && (
        <ShotLanding data-testid="shot-landing" $color={drop.color} $clearsLine={clearsLine} style={place(drop.toX, drop.toY)}>
          {clearsLine && '★'}
        </ShotLanding>
      )}
    </div>
  );
};
