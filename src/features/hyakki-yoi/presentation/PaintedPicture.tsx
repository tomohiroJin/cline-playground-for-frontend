/**
 * 彩色の絵。縦3:4 の場所を先に取り、読み込むまではドット絵を見せる。読み込めなければ、ドット絵のままにする。
 * 写し終えた直後は、ドット絵を少し見せてから、彩色の絵を浮かび上がらせる。
 */
import React, { useState } from 'react';
import styled, { keyframes } from 'styled-components';
import type { Grid } from '../domain/grid';
import { PAINTING_SIZE } from './images';
import type { Painting } from './images';
import InkPicture from './InkPicture';
import { COLORS } from './theme';

type PaintedPictureProps = {
  readonly painting: Painting;
  readonly picture: Grid;
  /** 読み込むまでに見せるドット絵の、1マスの大きさ（CSS px） */
  readonly inkSize: number;
  /** 見える所に来るまで読み込まない */
  readonly lazy?: boolean;
  /** 浮かび上がらせる（写し終えた直後） */
  readonly emerging?: boolean;
};

/** 写し終えてから、彩色の絵が浮かび始めるまでの時間（ミリ秒） */
const EMERGE_DELAY_MS = 700;

const emerge = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const Box = styled.span`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  aspect-ratio: ${PAINTING_SIZE.width} / ${PAINTING_SIZE.height};
  overflow: hidden;
  background: ${COLORS.washi};
`;

const Image = styled.img`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;

  &[data-loaded='true'] {
    opacity: 1;
  }

  &[data-loaded='true'][data-emerging='true'] {
    animation: ${emerge} 0.9s ease-out both;
  }

  @media (prefers-reduced-motion: reduce) {
    &[data-loaded='true'][data-emerging='true'] {
      animation: none;
    }
  }
`;

const PaintedPicture: React.FC<PaintedPictureProps> = ({ painting, picture, inkSize, lazy = false, emerging = false }) => {
  const [shownAt] = useState(() => performance.now());
  // 読み込めた時点で決める、浮かび始めるまでの残り時間。読み込みに時間がかかっていれば、待たずに浮かべる
  const [delayMs, setDelayMs] = useState<number | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  return (
    <Box>
      <InkPicture picture={picture} inkSize={inkSize} />
      {!failed && (
        <Image
          src={painting.src}
          alt={painting.alt}
          width={PAINTING_SIZE.width}
          height={PAINTING_SIZE.height}
          loading={lazy ? 'lazy' : 'eager'}
          decoding="async"
          draggable={false}
          data-loaded={delayMs !== undefined}
          data-emerging={emerging}
          style={{ animationDelay: `${delayMs ?? 0}ms` }}
          onLoad={() => setDelayMs(Math.max(0, EMERGE_DELAY_MS - (performance.now() - shownAt)))}
          onError={() => setFailed(true)}
        />
      )}
    </Box>
  );
};

export default PaintedPicture;
