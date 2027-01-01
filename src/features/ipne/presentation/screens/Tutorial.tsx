/**
 * 初回プレイだけに出すチュートリアル
 */
import React, { useState } from 'react';
import { TUTORIAL_STEPS } from '../../domain/config/guide';
import {
  HelpContainer,
  HelpHint,
  HelpOverlay,
  HelpSection,
  HelpTitle,
  GuideText,
  LevelUpCloseButton,
  OverlayActions,
  OverlayPrimaryButton,
} from '../IpnePage.styles';

export const TutorialOverlay: React.FC<{ onFinish: () => void }> = ({ onFinish }) => {
  const [index, setIndex] = useState(0);
  const step = TUTORIAL_STEPS[index];
  const isLast = index === TUTORIAL_STEPS.length - 1;

  return (
    <HelpOverlay role="dialog" aria-label="チュートリアル">
      <HelpContainer>
        <HelpTitle>{step.title}</HelpTitle>
        <HelpSection>
          {step.lines.map(line => <GuideText key={line}>{line}</GuideText>)}
        </HelpSection>
        <OverlayActions>
          <OverlayPrimaryButton autoFocus onClick={isLast ? onFinish : () => setIndex(index + 1)}>
            {isLast ? 'はじめる' : '次へ'}
          </OverlayPrimaryButton>
          {!isLast && <LevelUpCloseButton onClick={onFinish}>スキップ</LevelUpCloseButton>}
        </OverlayActions>
        <HelpHint>{TUTORIAL_STEPS.length > 1 && `${index + 1} / ${TUTORIAL_STEPS.length}　`}読んでいる間、時間は進みません</HelpHint>
      </HelpContainer>
    </HelpOverlay>
  );
};
