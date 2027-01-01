/**
 * 絵巻。横長で、右から左へ読む。
 * 未解決の枠は霧の中に控えの前半だけ（縦書き）。解いた枠は、彩色の絵と朱の名札と朱印。
 * 解いた枠どうしは、すき間なくつなげて、1本の巻物に見せる。
 * 12体がそろうと、左端（巻末）に赤い円が昇る。結末で選んだ自分の控えは、そのさらに左に残る。
 */
import React, { useLayoutEffect, useRef } from 'react';
import styled, { keyframes } from 'styled-components';
import type { ScrollFrame, ScrollFrameState } from '../domain/scroll';
import { SEAL_LABELS } from '../domain/seal';
import { findPainting } from './images';
import InkPicture from './InkPicture';
import PaintedPicture from './PaintedPicture';
import { getInkSize } from './picture-size';
import { COLORS, PAPER_BACKGROUND } from './theme';

type EmakiScrollProps = {
  readonly frames: ReadonlyArray<ScrollFrame>;
  /** 続きになる問題の番号。この枠が見える位置から始める。12体がそろっていれば無い */
  readonly resumeIndex?: number | undefined;
  /** 枠から問題を開く */
  readonly onOpen: (puzzleIndex: number) => void;
  /** 巻末の赤い円から結末を開く。12体がそろうまでは渡さない（円を出さない） */
  readonly onOpenEnding?: (() => void) | undefined;
  /** 結末で選んだ自分の控え。選んでいなければ無い */
  readonly ownNote?: string | undefined;
};

/** 名札と朱印の帯の高さ */
const PLATE_HEIGHT_PX = 52;
const KANJI_NUMBERS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];

// 始まりを右端にする（reference.md 5章「絵巻」）
const Scroll = styled.ol`
  /* 枠の幅。スマホでは2枠が並んで見え、背の低い画面でも、下のボタンまで収まる大きさにする */
  --frame-width: max(150px, min(46vw, 27vh, 260px));
  --frame-height: calc(var(--frame-width) * 4 / 3 + ${PLATE_HEIGHT_PX}px);
  display: flex;
  flex-direction: row-reverse;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  margin: 0;
  padding: 10px 8px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  list-style: none;
  border-top: 6px solid ${COLORS.sumi};
  border-bottom: 6px solid ${COLORS.sumi};
`;

const FrameSlot = styled.li`
  flex: none;
  scroll-snap-align: center;
`;

const drift = keyframes`
  from { background-position: 0 0, 40px 60px; }
  to { background-position: 160px 0, -120px 60px; }
`;

const FrameButton = styled.button`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-sizing: border-box;
  width: var(--frame-width);
  height: var(--frame-height);
  padding: 8px;
  border: 1px solid ${COLORS.sumi};
  border-radius: 0;
  color: ${COLORS.shikkoku};
  font: inherit;
  cursor: pointer;

  /* 解いた枠は、和紙の地。枠線を付けず、隣の絵とつなげる（紙の継ぎ目だけを細く残す） */
  &[data-state='solved'] {
    justify-content: flex-start;
    gap: 0;
    padding: 0;
    border: 0;
    box-shadow: inset 1px 0 0 rgba(89, 88, 87, 0.35);
    background: ${COLORS.washi};
  }

  /* 未解決の枠は、同じ和紙の上をゆっくり流れる霧。字は墨 */
  &:not([data-state='solved']) {
    background:
      radial-gradient(closest-side, rgba(251, 250, 245, 0.34), transparent) 0 0 / 160px 160px,
      radial-gradient(closest-side, rgba(251, 250, 245, 0.28), transparent) 40px 60px / 200px 200px,
      ${COLORS.washiDim};
    animation: ${drift} 24s linear infinite alternate;
  }

  /* 写せる枠は、霧が晴れた明るい紙に、朱の太い枠 */
  &[data-state='open'] {
    border: 4px solid ${COLORS.shu};
    background-color: ${COLORS.washi};
  }

  &:disabled {
    border-style: dashed;
    cursor: default;
  }

  &:focus-visible {
    outline: 3px solid ${COLORS.shu};
    outline-offset: 2px;
  }

  /* 動きを減らす設定では、霧を流さない（霧の指定より弱くならないよう、同じセレクタで打ち消す） */
  @media (prefers-reduced-motion: reduce) {
    &:not([data-state='solved']) {
      animation: none;
    }
  }
`;

// 縦書きの控え（読める前半だけ）。墨の滲みは、同色の text-shadow を重ねる
const Hint = styled.span`
  writing-mode: vertical-rl;
  font-size: 1.125rem;
  letter-spacing: 0.15em;
  text-shadow:
    0 0 1px ${COLORS.shikkoku},
    0 0 6px rgba(13, 0, 21, 0.3);
`;

// 名札と朱印の帯。絵に文字を重ねないよう、絵の下に置く
const Plate = styled.span`
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
`;

// 朱の名札。字は漆黒（朱の上の生成りは明暗比が足りない）
const NamePlate = styled.span`
  padding: 2px 8px;
  background: ${COLORS.shu};
  color: ${COLORS.shikkoku};
  font-weight: bold;
`;

// 落款ふうに、朱の枠を少し傾ける
const SealMark = styled.span`
  padding: 0 4px;
  border: 2px solid ${COLORS.shuInk};
  color: ${COLORS.shikkoku};
  font-size: 0.875rem;
  transform: rotate(-6deg);
`;

const rise = keyframes`
  from { opacity: 0; transform: translateY(48px); }
  to { opacity: 1; transform: translateY(0); }
`;

// 巻末の余白。絵と同じ和紙の地に、赤い円をひとつ置く
const EndingButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: calc(var(--frame-width) * 0.7);
  height: var(--frame-height);
  padding: 0;
  border: 0;
  background: ${PAPER_BACKGROUND};
  cursor: pointer;

  &:focus-visible {
    outline: 3px solid ${COLORS.shu};
    outline-offset: 2px;
  }
`;

// 赤い円。朝日とも守りの火とも決めない。動きを減らす設定では、昇らせずに最初から置く
const Sun = styled.span`
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: ${COLORS.shu};
  animation: ${rise} 2.4s ease-out both;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

// 自分の控え。巻末の余白に、縦書きで残す
const OwnNote = styled.p`
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 56px;
  height: var(--frame-height);
  margin: 0;
  background: ${COLORS.washi};
  color: ${COLORS.shikkoku};
  font-size: 1rem;
  letter-spacing: 0.12em;
  writing-mode: vertical-rl;
`;

const STATE_NOTES: Readonly<Record<Exclude<ScrollFrameState, 'solved'>, string>> = {
  open: 'を写す',
  locked: '（まだ開いていない）',
  unavailable: '（まだ写せない）',
};

const describeFrame = (frame: ScrollFrame, index: number): string => {
  const number = KANJI_NUMBERS[index] ?? String(index + 1);
  if (frame.state === 'solved') {
    return `${number} ${frame.yokai.name}${frame.seal === undefined ? '' : `（朱印：${SEAL_LABELS[frame.seal]}）`}`;
  }
  return `${number} 控え「${frame.yokai.hint}」${STATE_NOTES[frame.state]}`;
};

const renderPicture = ({ yokai, picture = [] }: ScrollFrame) => {
  const painting = findPainting(yokai.id);
  const inkSize = getInkSize(picture[0]?.length ?? 0);
  return painting === undefined ? (
    <InkPicture picture={picture} inkSize={inkSize} />
  ) : (
    <PaintedPicture painting={painting} picture={picture} inkSize={inkSize} lazy />
  );
};

const renderSolvedFrame = (frame: ScrollFrame) => (
  <>
    {renderPicture(frame)}
    <Plate>
      <NamePlate>{frame.yokai.name}</NamePlate>
      {frame.seal !== undefined && <SealMark>{SEAL_LABELS[frame.seal]}</SealMark>}
    </Plate>
  </>
);

const EmakiScroll: React.FC<EmakiScrollProps> = ({ frames, resumeIndex, onOpen, onOpenEnding, ownNote }) => {
  const startRef = useRef<HTMLLIElement>(null);
  const complete = onOpenEnding !== undefined;

  // 描かれる前に巻く。後から巻くと、右端が一瞬見え、見えない枠の絵まで読み込む。
  // 続きの枠が見える位置から始める。12体がそろっていたら巻末（左端）から（jsdom には scrollIntoView が無い）
  useLayoutEffect(() => {
    startRef.current?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
  }, [complete, resumeIndex]);

  return (
    <Scroll aria-label="絵巻">
      {frames.map((frame, index) => {
        const { puzzleIndex } = frame;
        const canOpen =
          puzzleIndex !== undefined && (frame.state === 'solved' || frame.state === 'open');
        return (
          <FrameSlot
            key={frame.yokai.id}
            ref={!complete && puzzleIndex !== undefined && puzzleIndex === resumeIndex ? startRef : undefined}
          >
            <FrameButton
              type="button"
              data-state={frame.state}
              aria-label={describeFrame(frame, index)}
              disabled={!canOpen}
              onClick={() => {
                if (puzzleIndex !== undefined) onOpen(puzzleIndex);
              }}
            >
              {frame.state === 'solved' ? (
                renderSolvedFrame(frame)
              ) : (
                <Hint>{frame.yokai.hint}</Hint>
              )}
            </FrameButton>
          </FrameSlot>
        );
      })}
      {complete && (
        <FrameSlot ref={startRef}>
          <EndingButton
            type="button"
            aria-label="巻末の赤い円（結末を読む）"
            onClick={onOpenEnding}
          >
            <Sun data-sun="true" />
          </EndingButton>
        </FrameSlot>
      )}
      {complete && ownNote !== undefined && (
        <FrameSlot>
          <OwnNote>{ownNote}</OwnNote>
        </FrameSlot>
      )}
    </Scroll>
  );
};

export default EmakiScroll;
