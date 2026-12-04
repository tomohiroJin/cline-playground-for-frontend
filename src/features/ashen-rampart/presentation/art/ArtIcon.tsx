/**
 * 灰燼の城壁 - 絵を1つの svg で描く部品
 *
 * 絵（ArtRenderer）は viewBox 0 0 100 100 の中に置く <g> だけを返す。
 * ここで <svg> に包み、読み上げから隠す（名前は周りの aria-label が読む）。
 */
import React from 'react';
import type { ArtRenderer } from './card-art';

type Props = { art: ArtRenderer; artId: string } & Omit<React.SVGProps<SVGSVGElement>, 'ref'>;

export const ArtIcon: React.FC<Props> = ({ art, artId, ...rest }) => (
  <svg
    viewBox="0 0 100 100"
    aria-hidden="true"
    focusable="false"
    data-art={artId}
    width="100%"
    height="100%"
    {...rest}
  >
    {art()}
  </svg>
);
