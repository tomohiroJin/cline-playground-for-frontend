/**
 * 物語の画面（プロローグ・層の合間・結末で共用する）
 *
 * 絵を画面いっぱいに見せ、本文を1行ずつ出す。読む速さは人によるので、押すまで次の場面へは進まない。
 */
import React, { useCallback, useEffect, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import { StoryScene } from '../../domain/types/stage';
import { HUD } from '../hud-theme';
import { SkipButton } from '../IpnePage.styles';
import { getStoryImage } from '../services/story-images';

const LINE_INTERVAL_MS = 1100;

/** 絵の下に本文を置く縦長の画面 */
const TALL = '@media (max-aspect-ratio: 1/1)';

const appear = keyframes`
  from { opacity: 0; }
`;

const drift = keyframes`
  from { transform: scale(1.06); }
`;

const Screen = styled.div`
  position: absolute;
  inset: 0;
  z-index: 50;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  overflow: hidden;
  background: #05070a;
  cursor: pointer;

  ${TALL} {
    justify-content: center;
  }
`;

const Picture = styled.img`
  position: absolute;
  inset: 0 0 auto;
  width: 100%;
  /* 下は本文の帯に隠れるので、その分だけ低くして絵の全体を見せる */
  height: 78%;
  object-fit: cover;
  animation: ${appear} 1.2s ease-out, ${drift} 14s ease-out;

  ${TALL} {
    position: static;
    flex-shrink: 0;
    height: auto;
    aspect-ratio: 16 / 9;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Caption = styled.div`
  position: relative;
  box-sizing: border-box;
  width: 100%;
  padding: 4rem max(2rem, calc(50% - 26rem)) 1.25rem;
  background: linear-gradient(transparent, rgba(5, 7, 10, 0.8) 5rem, #05070a 9rem);

  ${TALL} {
    min-height: 0;
    overflow-y: auto;
    padding: 1.25rem 1.25rem 1rem;
    background: none;
  }
`;

const Title = styled.h2`
  display: flex;
  align-items: baseline;
  gap: 1rem;
  margin: 0 0 0.75rem;
  font-family: ${HUD.serif};
  font-size: 1.5rem;
  letter-spacing: 0.14em;
  color: ${HUD.lamp};
`;

const RecordTag = styled.p`
  margin: 0 0 0.4rem;
  font-size: 0.8rem;
  letter-spacing: 0.1em;
  color: ${HUD.signal};
`;

const Line = styled.p`
  margin: 0.25rem 0;
  font-family: ${HUD.serif};
  font-size: 1.05rem;
  line-height: 1.65;
  text-wrap: pretty;
  color: ${HUD.text};
  opacity: 0;
  transition: opacity 0.8s ease-in;

  &[data-shown='true'] {
    opacity: 1;
  }

  ${TALL} {
    font-size: 0.98rem;
  }
`;

const Note = styled.p`
  margin: 0.9rem 0 0;
  font-size: 0.85rem;
  color: ${HUD.signal};
`;

const Controls = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 1.1rem;
`;

const Dots = styled.div`
  display: flex;
  gap: 0.5rem;
`;

const Dot = styled.span<{ $active: boolean }>`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: ${({ $active }) => ($active ? HUD.lamp : 'rgba(255, 255, 255, 0.25)')};
`;

const NextButton = styled.button`
  min-width: 7rem;
  padding: 0.75rem 1.5rem;
  border: 1px solid ${HUD.lamp};
  border-radius: 0.5rem;
  background: rgba(255, 181, 98, 0.16);
  color: ${HUD.lamp};
  font-size: 1rem;
  cursor: pointer;

  &:hover {
    background: rgba(255, 181, 98, 0.3);
  }
`;

export const StorySlides: React.FC<{ story: StoryScene; onFinish: () => void }> = ({ story, onFinish }) => {
  const { slides, note } = story;
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(1);
  const slide = slides[index];
  const isLast = index === slides.length - 1;
  const isAllShown = shown >= slide.lines.length;
  const image = getStoryImage(slide.imageKey);

  useEffect(() => {
    if (isAllShown) return;
    const timer = setTimeout(() => setShown(count => count + 1), LINE_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [isAllShown, shown]);

  const advance = useCallback(() => {
    if (!isAllShown) {
      setShown(slide.lines.length);
    } else if (isLast) {
      onFinish();
    } else {
      setIndex(index + 1);
      setShown(1);
    }
  }, [isAllShown, isLast, index, onFinish, slide.lines.length]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // ボタンに合わせているときは、ボタン自身の動きに任せる
      if (event.repeat || event.target instanceof HTMLButtonElement) return;
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      advance();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [advance]);

  return (
    <Screen onClick={advance}>
      {image && <Picture key={slide.imageKey} src={image.src} alt={image.alt} />}
      <Caption>
        {slide.fromRecords && <RecordTag>三人の記録</RecordTag>}
        <Title>{slide.title}</Title>
        {slide.lines.map((line, i) => (
          <Line key={`${index}-${i}`} data-shown={i < shown}>{line}</Line>
        ))}
        {isLast && note && <Note>{note}</Note>}
        <Controls onClick={event => event.stopPropagation()}>
          <SkipButton onClick={onFinish}>スキップ</SkipButton>
          <Dots aria-hidden="true">
            {slides.map(({ imageKey }, i) => <Dot key={imageKey} $active={i === index} />)}
          </Dots>
          <NextButton onClick={advance}>次へ</NextButton>
        </Controls>
      </Caption>
    </Screen>
  );
};
