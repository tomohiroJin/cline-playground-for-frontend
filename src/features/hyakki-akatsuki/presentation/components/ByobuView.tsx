/**
 * 屏風（六曲一双、十二の扇）。名簿の順に、右端が一番目。覚えた形の扇には影の絵が入り、まだの扇は白いまま。
 * 広い画面では右隻と左隻を横に並べ、狭い画面では右隻を上、左隻を下に置く。
 * 扇を選ぶと、大きな絵と図鑑文を読める。白い扇なら、ばあさまの手がかり（会える刻と、歌の要否）を出す。絵所の場面も、ここから読み返せる。
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import styled, { css, keyframes } from 'styled-components';
import type { AkatsukiRecord } from '../../application/record';
import { FAN_HINTS } from '../../domain/hints';
import { EDOKORO_SCENES, ZUKAN_CREDO, ZUKAN_NOTES } from '../../domain/story';
import type { EdokoroScene } from '../../domain/story';
import { YOKAI_IDS } from '../../domain/yokai';
import type { YokaiId } from '../../domain/yokai';
import { COLORS } from '../colors';
import { REACH_NOTE, describeBestNight, goalOf } from '../best-night-text';
import { ORDINALS, fanNameOf } from '../fan-names';
import { SHAPE_ART } from '../story-art';
import { MINCHO, YOKAI_FUDA } from '../yokai-fuda';
import { Fan } from './Fan';
import { SceneView } from './SceneView';

/** 右隻と左隻を横に並べる幅 */
const WIDE = '(min-width: 760px)';

const Room = styled.section`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  width: min(92vw, 1200px);
`;

const Heading = styled.h2`
  margin: 0;
  outline: none;
  font-family: ${MINCHO};
  font-size: 1.25rem;
`;

const Lead = styled.p`
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.6;
`;

const BestNightLine = styled.span`
  display: block;
`;

// 右隻が先（右、または上）
const Pair = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  width: 100%;

  @media ${WIDE} {
    flex-direction: row-reverse;
    justify-content: center;
    gap: 28px;
  }
`;

const Screen = styled.ol`
  display: flex;
  flex: 1;
  flex-direction: row-reverse;
  width: 100%;
  max-width: 580px;
  margin: 0;
  padding: 6px 0;
  list-style: none;
`;

const Slot = styled.li`
  flex: 1;
  min-width: 0;
`;

const inkIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

/** 折れた扇の傾き。隣どうしで向きを変えると、端がつながって、ジグザグに立って見える */
const FOLD = 'skewY(3deg)';
const FOLD_BACK = 'skewY(-3deg)';

const FanButton = styled.button<{ $isBack: boolean; $isSeen: boolean; $isSelected: boolean; $isNew: boolean }>`
  display: block;
  width: 100%;
  padding: 0;
  border: none;
  background: transparent;
  color: ${COLORS.kinari};
  font-family: ${MINCHO};
  font-size: 1rem;
  line-height: 1.5;
  cursor: pointer;

  /* 上下は金具の帯、左右は細い縁。奥へ折れる白い扇は、少し暗くする（絵の扇は、もともと暗いので変えない） */
  > span:first-child {
    display: block;
    box-sizing: border-box;
    aspect-ratio: 5 / 11;
    border: solid ${COLORS.oudo};
    border-width: 4px 1px;
    /* 選んだ扇の枠が、隣の扇に隠れないようにする */
    position: relative;
    z-index: ${({ $isSelected }) => ($isSelected ? 1 : 0)};
    transform: ${({ $isBack }) => ($isBack ? FOLD_BACK : FOLD)};
    filter: ${({ $isBack, $isSeen }) => ($isBack && !$isSeen ? 'brightness(0.86)' : 'none')};
    outline: ${({ $isSelected }) => ($isSelected ? `3px solid ${COLORS.shu}` : 'none')};
    outline-offset: 1px;
  }

  > span:first-child img {
    ${({ $isNew }) =>
      $isNew &&
      css`
        animation: ${inkIn} 1200ms ease-in 1;
      `}

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }

  &:focus-visible {
    outline: none;
  }

  &:focus-visible > span:first-child {
    outline: 3px double ${COLORS.kinari};
    outline-offset: 2px;
  }
`;

// 札の字は絵に重ねず、扇の下に置く。選んだ扇には下線も引く（色だけにしない）
const FanLabel = styled.span<{ $isSelected: boolean }>`
  display: block;
  min-height: 1.5em;
  margin-top: 6px;
  text-decoration: ${({ $isSelected }) => ($isSelected ? 'underline' : 'none')};
  text-underline-offset: 4px;
`;

const Detail = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 14px;
  width: min(100%, 560px);
  min-height: 154px;
  padding: 12px;
  box-sizing: border-box;
  border: 1px solid ${COLORS.sumi};
  border-radius: 8px;
  background: ${COLORS.kuro};
  text-align: left;
`;

const Portrait = styled.img`
  flex: none;
  width: 128px;
  height: 128px;
  object-fit: cover;
  background: ${COLORS.shikkoku};

  @media ${WIDE} {
    width: 200px;
    height: 200px;
  }
`;

const Note = styled.p`
  margin: 0;
  font-family: ${MINCHO};
  font-size: 0.9375rem;
  line-height: 1.75;
`;

const Scenes = styled.ul`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  width: min(100%, 560px);
  margin: 0;
  padding: 0;
  list-style: none;
`;

const SceneButton = styled.button`
  width: 100%;
  min-height: 52px;
  padding: 4px 2px;
  border: 1px solid ${COLORS.kinari};
  border-radius: 8px;
  background: ${COLORS.kuro};
  color: ${COLORS.kinari};
  font-family: ${MINCHO};
  font-size: 0.875rem;
  line-height: 1.5;
  cursor: pointer;

  > span {
    display: block;
  }

  &:disabled {
    border: 1px dashed ${COLORS.sumi};
    background: transparent;
    cursor: default;
    opacity: 0.8;
  }
`;

const BackButton = styled.button`
  min-width: 160px;
  min-height: 48px;
  padding: 8px 16px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 8px;
  background: ${COLORS.kuro};
  color: ${COLORS.kinari};
  font-size: 1rem;
  cursor: pointer;
`;

const HALF = YOKAI_IDS.length / 2;
const SCREENS = [
  { name: '右隻', yokai: YOKAI_IDS.slice(0, HALF) },
  { name: '左隻', yokai: YOKAI_IDS.slice(HALF) },
] as const;

const NOT_SEEN = 'まだ見ていない。';

type ByobuViewProps = {
  readonly record: AkatsukiRecord;
  /** 今夜増えた扇（墨がにじむように、絵を出す） */
  readonly added: ReadonlyArray<YokaiId>;
  /** 絵所の場面を開いたとき（読んだ印を付ける） */
  readonly onReadScene: (scene: EdokoroScene) => void;
  readonly onClose: () => void;
};

export const ByobuView: React.FC<ByobuViewProps> = ({ record, added, onReadScene, onClose }) => {
  const { seen, highScore, bestNight } = record;
  const isFull = seen.length === YOKAI_IDS.length;
  // 開いたときは、今夜増えた扇、なければ覚えたうちの最後の扇を選んでおく
  const [selected, setSelected] = useState<YokaiId | undefined>(added[added.length - 1] ?? seen[seen.length - 1]);
  const [scene, setScene] = useState<EdokoroScene | undefined>(undefined);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // 開いたとき（場面から戻ったときも）は、屏風の頭から見せる
  useLayoutEffect(() => {
    if (scene) return;
    if (window.scrollY > 0) window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [scene]);

  useEffect(() => {
    if (scene) return undefined;
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !event.repeat) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [scene, onClose]);

  if (scene) {
    return <SceneView scene={scene} heading={scene.title} nextLabel="屏風へもどる" onNext={() => setScene(undefined)} />;
  }

  return (
    <Room aria-label="屏風" data-testid="byobu">
      <Heading ref={headingRef} tabIndex={-1}>
        屏風 <span data-testid="seen-count">{seen.length}</span>／{YOKAI_IDS.length}
      </Heading>
      <Lead>
        {ZUKAN_CREDO}最高点 <span data-testid="high-score">{highScore}</span> 点。
        {(isFull || bestNight) && (
          <BestNightLine data-testid="best-night">
            {isFull && goalOf(bestNight)}
            {bestNight && describeBestNight(bestNight)}
            {bestNight?.reach !== undefined && <small>{REACH_NOTE}</small>}
          </BestNightLine>
        )}
      </Lead>
      <Pair>
        {SCREENS.map(({ name, yokai: fans }) => (
          <Screen key={name} aria-label={name}>
            {fans.map((yokai, index) => {
              const isSeen = seen.includes(yokai);
              const isSelected = selected === yokai;
              const ordinal = fanNameOf(yokai);
              return (
                <Slot key={yokai} data-fan={yokai} data-seen={isSeen ? 'true' : 'false'} data-added={added.includes(yokai) ? 'true' : undefined}>
                  <FanButton
                    type="button"
                    aria-label={isSeen ? `${ordinal}、${YOKAI_FUDA[yokai]}` : `${ordinal}、白いまま`}
                    aria-pressed={isSelected}
                    $isBack={index % 2 === 1}
                    $isSeen={isSeen}
                    $isSelected={isSelected}
                    $isNew={added.includes(yokai)}
                    onClick={() => setSelected(yokai)}
                  >
                    <span>
                      <Fan yokai={yokai} isSeen={isSeen} />
                    </span>
                    <FanLabel $isSelected={isSelected}>{isSeen ? YOKAI_FUDA[yokai] : ''}</FanLabel>
                  </FanButton>
                </Slot>
              );
            })}
          </Screen>
        ))}
      </Pair>
      <Detail data-testid="fan-detail" data-yokai={selected} aria-live="polite">
        {selected === undefined ? (
          <Note>扇は、どれも白いまま。形を覚えると、ひとつずつ絵が入る。</Note>
        ) : seen.includes(selected) ? (
          <>
            <Portrait key={selected} src={SHAPE_ART[selected].src} alt={SHAPE_ART[selected].alt} width={560} height={560} decoding="async" />
            <Note>{ZUKAN_NOTES[selected]}</Note>
          </>
        ) : (
          <Note>
            {NOT_SEEN}ばあさまに聞いた。{FAN_HINTS[selected].text}
          </Note>
        )}
      </Detail>
      <Scenes aria-label="絵所の場面">
        {EDOKORO_SCENES.map((item) => {
          const missing = item.from - seen.length;
          return (
            <li key={item.id}>
              <SceneButton
                type="button"
                disabled={missing > 0}
                data-edokoro={item.id}
                onClick={() => {
                  onReadScene(item);
                  setScene(item);
                }}
              >
                <span>{ORDINALS[item.from - 1]}扇</span>{' '}
                <span>{missing > 0 ? `あと${missing}扇` : item.title}</span>
              </SceneButton>
            </li>
          );
        })}
      </Scenes>
      <BackButton type="button" onClick={onClose}>
        もどる
      </BackButton>
    </Room>
  );
};
