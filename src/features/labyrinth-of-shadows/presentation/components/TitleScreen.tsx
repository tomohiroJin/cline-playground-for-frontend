import React, { useState, useEffect, useCallback } from 'react';
import { CONFIG } from '../../domain/config';
import { CONTENT } from '../../domain/content';
import type { Difficulty } from '../../domain/types';
import {
  PageContainer,
  Overlay,
  TitleContainer,
  TitleMain,
  TitleSub,
  TitleChapter,
  MenuContainer,
  DiffButton,
  ButtonContent,
  ButtonInfo,
  ModalContent,
  DemoIcon,
  DemoTitle,
  DemoList,
  DemoDots,
  DemoDot,
  HelpPanel,
  HelpButton,
  HelpButtons,
} from '../styles/game.styles';
import { JOURNAL } from '../../domain/journal-text';
import { EMPTY_PROGRESS, type Progress } from '../../infrastructure/progress-storage';
import { Backdrop } from '../three/backdrop/Backdrop';
import { HowToPlay } from './HowToPlay';
import { Journal } from './Journal';

interface TitleScreenProps {
  onStart: (d: Difficulty) => void;
  highScores: Record<string, number>;
  progress?: Progress;
}

/** 自動の説明を出すまでの時間（ms）。まず景色を見せる */
const DEMO_DELAY = 12_000;

export const TitleScreen: React.FC<TitleScreenProps> = ({ onStart, highScores, progress = EMPTY_PROGRESS }) => {
  const [demoIdx, setDemoIdx] = useState(-1);
  const [demoActive, setDemoActive] = useState(false);

  const [helpOpen, setHelpOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const closeJournal = useCallback(() => setJournalOpen(false), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  // 遊び方を読んでいる間は、自動の説明を重ねない
  useEffect(() => {
    if (helpOpen || journalOpen) return;
    const t = setTimeout(() => {
      setDemoActive(true);
      setDemoIdx(0);
    }, DEMO_DELAY);
    return () => clearTimeout(t);
  }, [helpOpen, journalOpen]);

  useEffect(() => {
    if (!demoActive || demoIdx < 0) return;
    const t = setTimeout(() => setDemoIdx((demoIdx + 1) % CONTENT.demo.length), 4500);
    return () => clearTimeout(t);
  }, [demoActive, demoIdx]);

  const closeDemo = useCallback(() => {
    if (demoActive) {
      setDemoActive(false);
      setDemoIdx(-1);
    }
  }, [demoActive]);

  useEffect(() => {
    ['keydown', 'mousedown', 'touchstart'].forEach(e => window.addEventListener(e, closeDemo));
    return () =>
      ['keydown', 'mousedown', 'touchstart'].forEach(e => window.removeEventListener(e, closeDemo));
  }, [closeDemo]);

  const currentSlide = demoActive && demoIdx >= 0 ? CONTENT.demo[demoIdx] : null;

  return (
    <PageContainer>
      <Backdrop scene={progress.chapterCleared ? 'titleCleared' : 'title'} />

      {currentSlide && (
        <Overlay>
          <ModalContent>
            <DemoIcon>{currentSlide.icon}</DemoIcon>
            <DemoTitle>{currentSlide.title}</DemoTitle>
            <DemoList>
              {currentSlide.items.map((item, i) => (
                <li
                  key={i}
                  style={{
                    display: 'flex',
                    gap: '0.75rem',
                    marginBottom: '0.5rem',
                    fontSize: '1.125rem',
                  }}
                >
                  <span style={{ color: '#4ade80' }}>✓</span>
                  {item}
                </li>
              ))}
            </DemoList>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                width: '100%',
                alignItems: 'center',
              }}
            >
              <DemoDots>
                {CONTENT.demo.map((_, i) => (
                  <DemoDot key={i} $active={i === demoIdx} />
                ))}
              </DemoDots>
              <span style={{ color: '#9ca3af', fontSize: '0.875rem' }}>クリックで閉じる</span>
            </div>
          </ModalContent>
        </Overlay>
      )}

      <TitleContainer>
        <TitleMain>迷宮の影</TitleMain>
        <TitleSub>LABYRINTH OF SHADOWS</TitleSub>
        <TitleChapter>
          {`${CONTENT.chapter.number}　${CONTENT.chapter.title}`}
          {progress.chapterCleared && '　了 ── つづく'}
        </TitleChapter>

        <MenuContainer>
          {(
            Object.entries(CONFIG.difficulties) as [
              Difficulty,
              { label: string; size: number; time: number; lives: number; gradient: string },
            ][]
          ).map(([key, cfg]) => (
            <DiffButton key={key} onClick={() => onStart(key)} $gradientClass={cfg.gradient}>
              <ButtonContent>
                <div>{cfg.label}</div>
                <ButtonInfo>
                  <div>
                    {cfg.size * CONFIG.mazeScale}×{cfg.size * CONFIG.mazeScale}
                  </div>
                  <div>
                    {cfg.time}秒・ライフ {cfg.lives}
                  </div>
                  <div style={{ color: '#e6b450', fontSize: '0.75rem' }}>
                    HI: {highScores[key] || 0}
                  </div>
                </ButtonInfo>
              </ButtonContent>
            </DiffButton>
          ))}
        </MenuContainer>

        <HelpPanel>
          <HelpButtons>
            <HelpButton onClick={() => setHelpOpen(true)}>遊び方と全操作</HelpButton>
            {progress.notes.length > 0 && (
              <HelpButton onClick={() => setJournalOpen(true)}>{`手記 ${progress.notes.length} / ${JOURNAL.length}`}</HelpButton>
            )}
          </HelpButtons>
        </HelpPanel>
      </TitleContainer>

      {helpOpen && <HowToPlay onClose={closeHelp} />}
      {journalOpen && <Journal notes={progress.notes} onClose={closeJournal} />}
    </PageContainer>
  );
};
