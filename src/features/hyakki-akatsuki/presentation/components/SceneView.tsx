/**
 * 物語の1場面（絵・文・ボタン）。盤面の代わりに出す。
 * ボタンのほか、場面のどこを押しても、矢印キー・WASD・Enter・スペース・Esc でも、すぐ先へ進む。
 * 飛ばしたキーは、ここで受け取って終わりにする（盤面の1手にしない。押しっぱなしは use-akatsuki-game が受け付けない）。
 */
import React, { useEffect, useId, useLayoutEffect } from 'react';
import styled from 'styled-components';
import type { StoryScene } from '../../domain/story';
import { COLORS } from '../colors';
import { MINCHO } from '../yokai-fuda';
import { ScenePicture } from './ScenePicture';

// 絵・文・ボタンが1画面に収まるよう、背の低い画面では、絵の幅を高さに合わせて縮める（390px は、文が4行のときの、絵のほかの高さ）
// 文の下に足すもの（extra）があれば、そのぶんも絵を縮めて、ボタンを画面の外へ押し出さない
const EXTRA_HEIGHT_PX = 130;

const Section = styled.section<{ $hasExtra: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  width: clamp(${({ $hasExtra }) => ($hasExtra ? 160 : 260)}px, calc((100svh - ${({ $hasExtra }) => 390 + ($hasExtra ? EXTRA_HEIGHT_PX : 0)}px) * 1.5), min(92vw, 600px));
  cursor: pointer;
`;

const Heading = styled.h2`
  margin: 0;
  font-family: ${MINCHO};
  font-size: 1.125rem;
`;

const Text = styled.p`
  width: min(92vw, 480px);
  margin: 0;
  font-family: ${MINCHO};
  font-size: 1.0625rem;
  line-height: 1.9;
  text-align: left;
`;

const Buttons = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
  width: min(92vw, 420px);
`;

const SceneButton = styled.button<{ $quiet?: boolean }>`
  min-width: 128px;
  min-height: 48px;
  padding: 8px 16px;
  border: ${({ $quiet }) => ($quiet ? `1px solid ${COLORS.sumi}` : `2px solid ${COLORS.kinari}`)};
  border-radius: 8px;
  background: ${({ $quiet }) => ($quiet ? 'transparent' : COLORS.kuro)};
  color: ${COLORS.kinari};
  font-size: 1rem;
  cursor: pointer;
`;

const NEXT_KEYS: ReadonlyArray<string> = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'enter', ' '];

const isInteractive = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('button, a, input, select, textarea') !== null;

type SceneViewProps = {
  readonly scene: StoryScene;
  readonly heading?: string;
  readonly nextLabel: string;
  /** 文とボタンのあいだに添えるもの（高さは EXTRA_HEIGHT_PX まで） */
  readonly extra?: React.ReactNode;
  readonly onNext: () => void;
  /** 残りの場面をまとめて飛ばすボタン。残りが無ければ渡さない */
  readonly skip?: { readonly label: string; readonly onSkip: () => void };
};

export const SceneView: React.FC<SceneViewProps> = ({ scene, heading, nextLabel, onNext, skip, extra }) => {
  const textId = useId();

  // 前の画面で下のほうを見ていても、絵から見せる
  useLayoutEffect(() => {
    if (window.scrollY > 0) window.scrollTo(0, 0);
  }, [scene]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      const isSkip = key === 'escape';
      if (!isSkip && !NEXT_KEYS.includes(key)) return;
      // 押しっぱなしでは進めない（盤面で押していたキーや、前の場面を飛ばしたキーで、読む前に消えないように）
      if (event.repeat) {
        event.preventDefault();
        return;
      }
      // ボタンやリンクを選んでいるときの Enter とスペースは、そのボタンに任せる
      if ((key === 'enter' || key === ' ') && isInteractive(event.target)) return;
      event.preventDefault();
      if (isSkip && skip) skip.onSkip();
      else onNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onNext, skip]);

  return (
    <Section
      aria-label={heading ?? '物語'}
      data-testid="scene"
      data-scene={scene.id}
      $hasExtra={extra !== undefined}
      onClick={(event) => {
        if (!isInteractive(event.target)) onNext();
      }}
    >
      {heading && <Heading>{heading}</Heading>}
      <ScenePicture scene={scene.id} />
      <Text id={textId} data-testid="scene-text">
        {scene.text}
      </Text>
      {extra}
      <Buttons>
        {/* 場面が替わるたびにボタンを選び直し、Enter だけで進めるようにする。文は、ボタンの説明として読み上げる */}
        <SceneButton key={scene.id} type="button" autoFocus aria-describedby={textId} onClick={onNext}>
          {nextLabel}
        </SceneButton>
        {skip && (
          <SceneButton type="button" $quiet onClick={skip.onSkip}>
            {skip.label}
          </SceneButton>
        )}
      </Buttons>
    </Section>
  );
};
