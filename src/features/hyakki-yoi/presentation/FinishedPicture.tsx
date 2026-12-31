/**
 * 写し終えた絵。盤と入れ替わりに、×も罫線も無い絵を見せる。
 * 彩色の絵があれば（絵巻の12体）、ドット絵から彩色の絵へ変わる。無ければ（護符の紋）、和紙の地のドット絵のまま。
 * 写し終えた直後は、絵が見える位置へ送る。盤が消えてボタンの位置が動くので、
 * 最後のタップの続きで別のボタンを押さないよう、少しのあいだ画面を覆って受け止める。
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import type { Grid } from '../domain/grid';
import type { Painting } from './images';
import InkPicture from './InkPicture';
import PaintedPicture from './PaintedPicture';
import { getFinishedInkSize } from './picture-size';
import { PAPER_BACKGROUND } from './theme';

type FinishedPictureProps = {
  readonly picture: Grid;
  readonly label: string;
  /** 彩色の絵。護符の紋には無い */
  readonly painting?: Painting | undefined;
  /** 写し終えた直後か。絵巻から見返すときは false */
  readonly finishing: boolean;
  /** 画面の覆いを外してよくなった */
  readonly onSettled: () => void;
};

/** 写し終えた直後に、画面を覆っておく時間（ミリ秒） */
const SHIELD_MS = 700;

const appear = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const Paper = styled.div`
  outline: none;
  /* 上に固定された見出しの帯に隠れないようにする */
  scroll-margin-top: 72px;

  &[data-finishing='true'] {
    animation: ${appear} 0.5s ease-out both;
  }

  @media (prefers-reduced-motion: reduce) {
    &[data-finishing='true'] {
      animation: none;
    }
  }
`;

const DotPaper = styled(Paper)`
  padding: 12px;
  background: ${PAPER_BACKGROUND};
  background-blend-mode: multiply;
`;

// 絵の下に、名前・朱印・控えが一度に見える高さを残す
const PaintingPaper = styled(Paper)`
  width: min(100%, 340px, max(200px, (100vh - 230px) * 0.75));
`;

// 透明な覆い。押す操作だけを受け止める（文字の読み上げやキーボードは妨げない）
const Shield = styled.div`
  position: fixed;
  inset: 0;
  z-index: 9999;
`;

const FinishedPicture: React.FC<FinishedPictureProps> = ({ picture, label, painting, finishing, onSettled }) => {
  const paperRef = useRef<HTMLDivElement>(null);
  // 覆いが外れたあとも、彩色の絵が浮かび上がるのを最後まで続ける
  const [emerging] = useState(finishing);
  const inkSize = getFinishedInkSize(picture[0]?.length ?? 0);

  // 描かれる前に送って、盤のあった位置の表示がちらつかないようにする（jsdom には scrollIntoView が無い）
  useLayoutEffect(() => {
    if (!finishing) return;
    paperRef.current?.scrollIntoView?.({ block: 'start' });
    // マスごとフォーカスが消えるので、絵に移す（続きの Tab で、次のボタンへ進める）
    paperRef.current?.focus({ preventScroll: true });
  }, [finishing]);

  useEffect(() => {
    if (!finishing) return undefined;
    const timer = window.setTimeout(onSettled, SHIELD_MS);
    return () => window.clearTimeout(timer);
  }, [finishing, onSettled]);

  return (
    <>
      {painting === undefined ? (
        <DotPaper ref={paperRef} role="img" aria-label={label} tabIndex={-1} data-finishing={finishing}>
          <InkPicture picture={picture} inkSize={inkSize} />
        </DotPaper>
      ) : (
        <PaintingPaper ref={paperRef} role="group" aria-label={label} tabIndex={-1} data-finishing={finishing}>
          <PaintedPicture painting={painting} picture={picture} inkSize={inkSize} emerging={emerging} />
        </PaintingPaper>
      )}
      {finishing && <Shield data-testid="finish-shield" aria-hidden="true" />}
    </>
  );
};

export default FinishedPicture;
