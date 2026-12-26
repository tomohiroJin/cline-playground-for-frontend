// スキルゲージコンポーネント

import React from 'react';
import type { SkillType, SkillInfo } from '../../domain/types';
import { CONFIG, SKILLS } from '../../domain/constants';
import {
  SkillGaugeContainer,
  GaugeBar,
  GaugeFill,
  SkillButtons,
  SkillBtn,
} from '../FalldownShooterPage.styles';

interface SkillGaugeProps {
  charge: number;
  onUseSkill: (skill: SkillType) => void;
}

/** ゲージとスキルのボタン。溜まるまでボタンは押せないが、何が使えるかは見せておく */
export const SkillGauge: React.FC<SkillGaugeProps> = React.memo(({ charge, onUseSkill }) => {
  const isFull = charge >= CONFIG.skill.maxCharge;

  return (
    <SkillGaugeContainer>
      <GaugeBar
        role="progressbar"
        aria-valuenow={Math.floor(charge)}
        aria-valuemax={100}
        aria-label="スキルゲージ"
      >
        <GaugeFill $width={charge} $isFull={isFull} />
      </GaugeBar>
      <span style={{ fontSize: '0.875rem', fontWeight: 'bold', minWidth: '2.75rem' }}>{Math.floor(charge)}%</span>
      <SkillButtons>
        {(Object.entries(SKILLS) as [SkillType, SkillInfo][]).map(([key, skill]) => (
          <SkillBtn
            key={key}
            onClick={() => onUseSkill(key)}
            disabled={!isFull}
            $color={skill.color}
            title={`${skill.name}: ${skill.desc}`}
            aria-label={`スキル: ${skill.name}`}
          >
            <span style={{ fontSize: '1.125rem' }}>{skill.icon}</span>
            <span style={{ fontSize: '0.75rem', marginLeft: '0.25rem' }}>{skill.key}</span>
          </SkillBtn>
        ))}
      </SkillButtons>
    </SkillGaugeContainer>
  );
});

SkillGauge.displayName = 'SkillGauge';
