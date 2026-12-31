/**
 * 小地図（戦場の外の空いている所に置く、専用の canvas）
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { drawAutoMap } from '../../application/use-cases/auto-mapping';
import type { AutoMapState, GameMap, Position } from '../../domain/types/world';
import { MiniMapCanvas } from '../IpnePage.styles';
import { calculateMiniMapLayout, MiniMapLayout } from './mini-map-layout';

/** 置き場所を測るための、画面の各部分の ref */
interface MiniMapSpaceRefs {
  regionRef: React.RefObject<HTMLElement | null>;
  fieldRef: React.RefObject<HTMLElement | null>;
  controlsRef: React.RefObject<HTMLElement | null>;
}

const isSameLayout = (a: MiniMapLayout | undefined, b: MiniMapLayout): boolean =>
  a !== undefined && a.left === b.left && a.top === b.top && a.size === b.size && a.coversField === b.coversField;

/** 画面の大きさに合わせて、小地図の置き場所を求める */
export const useMiniMapLayout = ({ regionRef, fieldRef, controlsRef }: MiniMapSpaceRefs): MiniMapLayout | undefined => {
  const [layout, setLayout] = useState<MiniMapLayout>();

  useLayoutEffect(() => {
    const region = regionRef.current;
    const field = fieldRef.current;
    const controls = controlsRef.current;
    if (!region || !field || !controls) return;

    const measure = () => {
      const origin = region.getBoundingClientRect();
      const toBox = (element: HTMLElement) => {
        const { left, top, width, height } = element.getBoundingClientRect();
        return { left: left - origin.left, top: top - origin.top, width, height };
      };
      const next = calculateMiniMapLayout({
        width: origin.width, height: origin.height, field: toBox(field), controls: toBox(controls),
      });
      setLayout(prev => (isSameLayout(prev, next) ? prev : next));
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    [region, field, controls].forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, [regionRef, fieldRef, controlsRef]);

  return layout;
};

export const MiniMap: React.FC<{
  layout: MiniMapLayout;
  map: GameMap;
  mapState: AutoMapState;
  player: Position;
  goalPos: Position;
}> = ({ layout: { left, top, size }, map, mapState, player: { x, y }, goalPos }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || map.length === 0) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(size * ratio);
    canvas.height = Math.round(size * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawAutoMap(ctx, map, mapState, { x, y }, goalPos, { x: 0, y: 0, size });
  }, [size, map, mapState, x, y, goalPos]);

  return <MiniMapCanvas ref={canvasRef} role="img" aria-label="小地図" style={{ left, top, width: size, height: size }} />;
};
