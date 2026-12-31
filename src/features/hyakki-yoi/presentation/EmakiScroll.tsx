/**
 * 絵巻。横長で、右から左へ読む。
 * 未解決の枠は霧の中に謎かけだけ（縦書き）。解いた枠は、写した絵と朱の名札と朱印。
 * 12体がそろうと、左端（巻末）に赤い円が昇る。
 */
import React, { useEffect, useRef } from 'react';
import styled, { keyframes } from 'styled-components';
import type { Grid } from '../domain/grid';
import type { ScrollFrame, ScrollFrameState } from '../domain/scroll';
import { SEAL_LABELS } from '../domain/seal';
import { getInkSize } from './picture-size';
import { COLORS } from './theme';

type EmakiScrollProps = {
  readonly frames: ReadonlyArray<ScrollFrame>;
  /** 続きになる問題の番号。この枠が見える位置から始める。12体がそろっていれば無い */
  readonly resumeIndex?: number | undefined;
  /** 枠から問題を開く */
  readonly onOpen: (puzzleIndex: number) => void;
  /** 巻末の赤い円から結末を開く。12体がそろうまでは渡さない（円を出さない） */
  readonly onOpenEnding?: (() => void) | undefined;
};

const FRAME_WIDTH_PX = 112;
const FRAME_HEIGHT_PX = 232;
const KANJI_NUMBERS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];

// 始まりを右端にする（reference.md 5章「絵巻」）
const Scroll = styled.ol`
  display: flex;
  flex-direction: row-reverse;
  gap: 8px;
  width: 100%;
  max-width: 100%;
  margin: 0;
  padding: 12px 8px;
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
  width: ${FRAME_WIDTH_PX}px;
  height: ${FRAME_HEIGHT_PX}px;
  padding: 8px;
  border: 1px solid ${COLORS.sumi};
  border-radius: 0;
  color: ${COLORS.kinari};
  font: inherit;
  cursor: pointer;

  /* 解いた枠は、和紙の地 */
  &[data-state='solved'] {
    background:
      radial-gradient(circle at 20% 30%, rgba(89, 88, 87, 0.12), transparent 60%),
      radial-gradient(circle at 80% 70%, rgba(195, 145, 67, 0.14), transparent 55%),
      ${COLORS.kinari};
    background-blend-mode: multiply;
    color: ${COLORS.shikkoku};
  }

  /* 未解決の枠は、黒の地にゆっくり流れる霧 */
  &:not([data-state='solved']) {
    background:
      radial-gradient(ellipse at 30% 40%, rgba(251, 250, 245, 0.22), transparent 60%) 0 0 / 160px
        160px,
      radial-gradient(ellipse at 70% 60%, rgba(251, 250, 245, 0.16), transparent 65%) 40px 60px /
        200px 200px,
      ${COLORS.kuro};
    animation: ${drift} 24s linear infinite alternate;
  }

  &[data-state='open'] {
    border: 2px solid ${COLORS.kinari};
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

// 縦書きの謎かけ。墨の滲みは、同色の text-shadow を重ねる
const Riddle = styled.span`
  writing-mode: vertical-rl;
  font-size: 1.125rem;
  letter-spacing: 0.15em;
  text-shadow:
    0 0 2px ${COLORS.kinari},
    0 0 6px rgba(251, 250, 245, 0.4);
`;

const Picture = styled.span<{ readonly $columns: number }>`
  display: grid;
  grid-template-columns: repeat(
    ${({ $columns }) => $columns},
    ${({ $columns }) => getInkSize($columns)}px
  );
  grid-auto-rows: ${({ $columns }) => getInkSize($columns)}px;
`;

const Ink = styled.span`
  &[data-ink='true'] {
    background: ${COLORS.shikkoku};
  }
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
  border: 2px solid ${COLORS.shu};
  color: ${COLORS.shikkoku};
  font-size: 0.875rem;
  transform: rotate(-6deg);
`;

const rise = keyframes`
  from { opacity: 0; transform: translateY(48px); }
  to { opacity: 1; transform: translateY(0); }
`;

// 巻末の余白。生成りの地に、赤い円をひとつ置く
const EndingButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: ${FRAME_WIDTH_PX}px;
  height: ${FRAME_HEIGHT_PX}px;
  padding: 0;
  border: 0;
  background: ${COLORS.kinari};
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
  return `${number} 謎かけ「${frame.yokai.riddle}」${STATE_NOTES[frame.state]}`;
};

const renderPicture = (picture: Grid) => (
  <Picture $columns={picture[0]?.length ?? 0} aria-hidden="true">
    {picture.flatMap((cells, row) =>
      cells.map((filled, col) => <Ink key={`${row}-${col}`} data-ink={filled} />)
    )}
  </Picture>
);

const renderSolvedFrame = (frame: ScrollFrame) => (
  <>
    {frame.picture !== undefined && renderPicture(frame.picture)}
    <NamePlate>{frame.yokai.name}</NamePlate>
    {frame.seal !== undefined && <SealMark>{SEAL_LABELS[frame.seal]}</SealMark>}
  </>
);

const EmakiScroll: React.FC<EmakiScrollProps> = ({ frames, resumeIndex, onOpen, onOpenEnding }) => {
  const startRef = useRef<HTMLLIElement>(null);
  const complete = onOpenEnding !== undefined;

  // 12体がそろっていたら、巻末（左端）が見える位置から始める（jsdom には scrollIntoView が無い）
  useEffect(() => {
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
                <Riddle>{frame.yokai.riddle}</Riddle>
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
    </Scroll>
  );
};

export default EmakiScroll;
