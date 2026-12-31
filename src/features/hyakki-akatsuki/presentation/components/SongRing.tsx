/**
 * 酔ったふりの歌を歌いながら打った手で、童から1度だけ広がる墨の輪。
 *  - 見覚えの大きな墨絵（InkBloom）と同じ手に出ることがある。輪はその上に重ね、生成りの筆あとに漆黒の縁を付けて、どちらの上でも読めるようにする
 *  - 盤面の外へはみ出すぶんは切り、横スクロールを作らない。指やマウスは素通しする。飾りなので読み上げない（文は知らせの行に出す）
 *  - 動きを減らす設定では広げず、童のまわりに、次の手まで止めて出す
 */
import React from 'react';
import styled, { keyframes } from 'styled-components';
import type { Position } from '../../domain/position';
import { COLORS } from '../colors';
import { toBoardPercent } from '../gain-label-spot';

/** 輪が広がりきって消えるまで（ミリ秒） */
export const SONG_RING_MS = 800;

/** 広がりきったときの直径（マスの数） */
const RING_CELLS = 6;

const spread = keyframes`
  0% { opacity: 1; transform: scale(0.18); }
  55% { opacity: 1; }
  100% { opacity: 0; transform: scale(1); }
`;

const Clip = styled.div`
  position: absolute;
  inset: 0;
  z-index: 4;
  overflow: hidden;
  pointer-events: none;
`;

const Ring = styled.svg`
  position: absolute;
  width: ${toBoardPercent(RING_CELLS)};
  height: ${toBoardPercent(RING_CELLS)};
  animation: ${spread} ${SONG_RING_MS}ms ease-out 1 both;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    transform: scale(0.24);
  }
`;

const STEPS = 72;

// 筆で1周したような、太さのむらのある輪。角度ごとの半径を式で決める（乱数は使わない）
const edgeOf = (radiusAt: (angle: number) => number): ReadonlyArray<string> =>
  Array.from({ length: STEPS + 1 }, (_, index) => {
    const angle = (index / STEPS) * Math.PI * 2;
    const radius = radiusAt(angle);
    return `${(50 + radius * Math.cos(angle)).toFixed(2)} ${(50 + radius * Math.sin(angle)).toFixed(2)}`;
  });

const OUTER = edgeOf((angle) => 46 + 0.8 * Math.sin(angle * 3 + 1));
const INNER = edgeOf((angle) => 41.5 + 2.4 * Math.sin(angle / 2) + 0.7 * Math.sin(angle * 5));
const RING_PATH = `M${OUTER.join('L')}ZM${[...INNER].reverse().join('L')}Z`;

export const SongRing: React.FC<{ readonly player: Position }> = ({ player }) => (
  <Clip data-song-ring="true" aria-hidden="true">
    <Ring
      viewBox="0 0 100 100"
      style={{ left: toBoardPercent(player.x + 0.5 - RING_CELLS / 2), top: toBoardPercent(player.y + 0.5 - RING_CELLS / 2) }}
    >
      <path d={RING_PATH} fill={COLORS.kinari} fillRule="evenodd" stroke={COLORS.shikkoku} strokeWidth="1.2" />
    </Ring>
  </Clip>
);
