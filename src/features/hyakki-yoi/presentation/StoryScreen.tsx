/**
 * 物語の画面（導入・幕間・結末）。1場面ずつ、絵・文・ボタンを出す。文字は絵に重ねない。
 * 「つづき」で送り、「とばす」でまとめて飛ばせる。最後の場面のボタンで閉じる。
 */
import React, { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import type { Scene } from '../domain/stories';
import { SCENE_IMAGES, SCENE_SIZE } from './images';
import { fitWideText } from './text-width';
import { COLORS, CONTROL_SIZE_PX } from './theme';

type StoryScreenProps = {
  /** 画面の名前（読み上げに使う） */
  readonly label: string;
  /** 見出し。幕間にだけある */
  readonly title?: string | undefined;
  readonly scenes: ReadonlyArray<Scene>;
  /** 最後の場面のボタン */
  readonly closeLabel: string;
  readonly onClose: () => void;
  /** 縦書きにする（結末） */
  readonly vertical?: boolean;
  /** 縦書きの文の左に添えるもの。場面の番号（0始まり）で決める */
  readonly renderBeside?: (sceneIndex: number) => React.ReactNode;
};

const Story = styled.section`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  width: 100%;
  outline: none;

  h2 {
    margin: 0;
    font-size: 1.125rem;
    letter-spacing: 0.2em;
  }
`;

// 絵の場所を先に取り、読み込みで文やボタンを動かさない。背の低い画面では、文とボタンが収まる分だけ縮める
const Picture = styled.img`
  display: block;
  width: min(100%, 600px, max(240px, (100vh - 400px) * 1.5));
  height: auto;
  aspect-ratio: ${SCENE_SIZE.width} / ${SCENE_SIZE.height};
  background: ${COLORS.kuro};
  color: ${COLORS.kinari};
  font-size: 0.875rem;

  &[data-vertical='true'] {
    width: min(100%, 480px, max(240px, (100vh - 470px) * 1.5));
  }
`;

const Text = styled.p`
  width: min(100%, 24em);
  min-height: 8em;
  margin: 0;
  padding: 0 4px;
  box-sizing: border-box;
  font-size: 1rem;
  line-height: 1.9;
  text-align: left;
`;

// 縦書き。行は右から左へ進み、添えるもの（円や控え）は文の左に置く
const VerticalStage = styled.div`
  display: flex;
  flex-direction: row-reverse;
  align-items: center;
  justify-content: center;
  gap: 14px;
  max-width: 100%;
  height: 17em;
  overflow-x: auto;
`;

const VerticalText = styled.p`
  flex: none;
  height: 100%;
  margin: 0;
  font-size: 1rem;
  line-height: 1.9;
  text-align: left;
  writing-mode: vertical-rl;
`;

const Actions = styled.div`
  display: flex;
  justify-content: center;
  gap: 12px;
`;

const NextButton = styled.button`
  min-width: ${fitWideText(6, 20)};
  min-height: ${CONTROL_SIZE_PX}px;
  padding: 0 20px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 4px;
  background: ${COLORS.kinari};
  color: ${COLORS.shikkoku};
  font-size: 1rem;
  font-weight: bold;
  cursor: pointer;
  touch-action: manipulation;

  &:focus-visible {
    outline: 3px solid ${COLORS.shu};
    outline-offset: 2px;
  }
`;

const SkipButton = styled(NextButton)`
  min-width: ${fitWideText(3, 20)};
  background: transparent;
  color: ${COLORS.kinari};
  font-weight: normal;
`;

const StoryScreen: React.FC<StoryScreenProps> = ({
  label,
  title,
  scenes,
  closeLabel,
  onClose,
  vertical = false,
  renderBeside,
}) => {
  const [index, setIndex] = useState(0);
  const storyRef = useRef<HTMLElement>(null);
  const scene = scenes[index];
  const isLast = index >= scenes.length - 1;

  // 前の画面のボタンごとフォーカスが消えるので、この画面に移す
  useEffect(() => {
    storyRef.current?.focus({ preventScroll: true });
  }, []);

  if (scene === undefined) return null;

  return (
    <Story ref={storyRef} aria-label={label} tabIndex={-1}>
      {title !== undefined && <h2>{title}</h2>}
      {/* 場面ごとに作り直し、前の場面の絵が残らないようにする */}
      <Picture
        key={scene.image}
        src={SCENE_IMAGES[scene.image]}
        alt={scene.alt}
        width={SCENE_SIZE.width}
        height={SCENE_SIZE.height}
        decoding="async"
        data-vertical={vertical}
      />
      {vertical ? (
        <VerticalStage>
          <VerticalText aria-live="polite">{scene.text}</VerticalText>
          {renderBeside?.(index)}
        </VerticalStage>
      ) : (
        <Text aria-live="polite">{scene.text}</Text>
      )}
      <Actions>
        {!isLast && (
          <SkipButton type="button" onClick={onClose}>
            とばす
          </SkipButton>
        )}
        {/* 場面を送っても同じボタンのままにして、キーボードで続けて送れるようにする */}
        <NextButton key="next" type="button" onClick={isLast ? onClose : () => setIndex(index + 1)}>
          {isLast ? closeLabel : 'つづき'}
        </NextButton>
      </Actions>
    </Story>
  );
};

export default StoryScreen;
