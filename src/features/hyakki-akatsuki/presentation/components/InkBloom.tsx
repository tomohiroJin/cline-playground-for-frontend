/**
 * 新しい形を見覚えた手で、その妖怪の墨絵を札の位置から大きく出し、盤面の上の自分の扇へ吸い込ませる。
 *  - 広がってから止まり（絵を読むあいだ）、縮みながら扇へ飛んで消える
 *  - 指やマウスは素通しする。次の手を打つと親が外すので、すぐに消える
 *  - 飾りなので読み上げない。動きを減らす設定では出さない（札と扇の絵だけが変わる）
 */
import React, { useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import styled, { keyframes } from 'styled-components';
import type { Position } from '../../domain/position';
import type { YokaiId } from '../../domain/yokai';
import { COLORS } from '../colors';
import { toBoardPercent } from '../gain-label-spot';
import type { LabelSpot } from '../gain-label-spot';
import { bloomSpotsOf } from '../ink-bloom-spot';
import type { BloomSpot } from '../ink-bloom-spot';
import { SHAPE_ART } from '../story-art';
import { BLOOM_MS } from '../timing';

// 0.1秒で広がり、0.55秒まで止まり、0.9秒で扇に着く
const bloom = keyframes`
  0% {
    opacity: 0.4;
    transform: translate(var(--from-x), var(--from-y)) scale(var(--from-scale));
    animation-timing-function: ease-out;
  }
  11%, 61% {
    opacity: 1;
    transform: none;
    animation-timing-function: ease-in;
  }
  90% { opacity: 1; }
  100% {
    opacity: 0;
    transform: translate(var(--to-x, 0), var(--to-y, -100%)) scale(var(--to-scale, 0.2));
  }
`;

const Place = styled.div<{ $paused: boolean }>`
  position: absolute;
  z-index: 3;
  pointer-events: none;
  /* 妖怪の危険範囲を見ているあいだは、範囲を隠さない */
  visibility: ${({ $paused }) => ($paused ? 'hidden' : 'visible')};

  @media (prefers-reduced-motion: reduce) {
    display: none;
  }
`;

const Picture = styled.img<{ $isBright: boolean }>`
  display: block;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  border: 2px solid ${COLORS.kinari};
  border-radius: 10px;
  background: ${COLORS.shikkoku};
  object-fit: cover;
  /* 暗い墨絵だけを明るくする。鬼は青と白が明るく、そのままで読める */
  filter: brightness(${({ $isBright }) => ($isBright ? 1 : 1.5)});
  animation: ${bloom} ${BLOOM_MS}ms linear 1 both;
`;

type PlaceStyle = React.CSSProperties & Readonly<Record<'--from-x' | '--from-y' | '--from-scale', string>>;

const toPercent = (ratio: number): string => `${ratio * 100}%`;

// 広がる前は、妖怪の札（マスの80%）に重ねる
const styleOf = (spot: BloomSpot, yokai: Position): PlaceStyle => ({
  left: toBoardPercent(spot.left),
  top: toBoardPercent(spot.top),
  width: toBoardPercent(spot.size),
  height: toBoardPercent(spot.size),
  '--from-x': toPercent((yokai.x + 0.5 - spot.left) / spot.size - 0.5),
  '--from-y': toPercent((yokai.y + 0.5 - spot.top) / spot.size - 0.5),
  '--from-scale': String(0.8 / spot.size),
});

export type NewShape = { readonly yokai: YokaiId; readonly position: Position };

type InkBloomProps = {
  readonly shapes: ReadonlyArray<NewShape>;
  readonly player: Position;
  /** 得点の理由の札の場所。なるべく重ねない */
  readonly labelSpot: LabelSpot;
  /** 扇の列。飛んでいく先を測る */
  readonly fansRef: RefObject<HTMLElement | null>;
  readonly isPaused: boolean;
  readonly onEnd: () => void;
};

type OneProps = Omit<InkBloomProps, 'shapes' | 'player' | 'labelSpot'> & { readonly shape: NewShape; readonly spot: BloomSpot };

const One: React.FC<OneProps> = ({ shape, spot, fansRef, isPaused, onEnd }) => {
  const placeRef = useRef<HTMLDivElement>(null);
  const { yokai, position } = shape;
  useLayoutEffect(() => {
    const place = placeRef.current;
    const from = place?.getBoundingClientRect();
    const to = fansRef.current?.querySelector(`[data-memorized="${yokai}"]`)?.getBoundingClientRect();
    if (!place || !from || !to || from.width === 0) return;
    place.style.setProperty('--to-x', `${to.x + to.width / 2 - (from.x + from.width / 2)}px`);
    place.style.setProperty('--to-y', `${to.y + to.height / 2 - (from.y + from.height / 2)}px`);
    place.style.setProperty('--to-scale', String(to.width / from.width));
  }, [fansRef, yokai]);
  return (
    <Place ref={placeRef} data-ink-bloom={yokai} aria-hidden="true" $paused={isPaused} style={styleOf(spot, position)}>
      <Picture src={SHAPE_ART[yokai].src} alt="" draggable={false} $isBright={yokai === 'oni'} onAnimationEnd={onEnd} />
    </Place>
  );
};

export const InkBloom: React.FC<InkBloomProps> = ({ shapes, player, labelSpot, ...rest }) => {
  const spots = bloomSpotsOf(player, shapes.map(({ position }) => position), labelSpot);
  return (
    <>
      {shapes.map((shape, index) => (
        <One key={shape.yokai} shape={shape} spot={spots[index]} {...rest} />
      ))}
    </>
  );
};
