import React from 'react';
import { MenuCard, GameTitle, StartButton } from '../styles';
import { ACHIEVEMENTS } from '../../domain/achievements';
import { describeAchievementProgress } from '../../domain/player-record';
import { getUnlockedAchievements } from '../../infrastructure/storage/achievement-storage';
import { getPlayerRecord } from '../../infrastructure/storage/player-record-storage';
import { getUnlockState } from '../../infrastructure/storage/unlock-storage';
import { PlayerRecordPanel } from './PlayerRecordPanel';

type AchievementListProps = {
  onBack: () => void;
};

export const AchievementList: React.FC<AchievementListProps> = ({ onBack }) => {
  const unlocked = getUnlockedAchievements();
  const record = getPlayerRecord();

  return (
    <MenuCard>
      <GameTitle>実績</GameTitle>
      <div style={{ width: '100%', marginBottom: '1.5rem' }}>
        {ACHIEVEMENTS.map(a => {
          const isUnlocked = unlocked.includes(a.id);
          const progress = isUnlocked ? undefined : describeAchievementProgress(a.id, record);
          return (
            <div
              key={a.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '10px',
                marginBottom: '8px',
                background: isUnlocked ? 'rgba(0, 210, 255, 0.1)' : 'rgba(0, 0, 0, 0.3)',
                borderRadius: '8px',
                border: isUnlocked ? '1px solid rgba(0, 210, 255, 0.3)' : '1px solid transparent',
                opacity: isUnlocked ? 1 : 0.5,
              }}
            >
              <span style={{ fontSize: '1.5rem' }}>{a.icon}</span>
              <div>
                <div style={{ color: isUnlocked ? 'var(--accent-color)' : '#888', fontWeight: 'bold', fontSize: '0.9rem' }}>
                  {a.name}
                </div>
                <div style={{ color: '#aaa', fontSize: '0.75rem' }}>
                  {a.description}
                </div>
                {progress && <div style={{ color: '#ffd700', fontSize: '0.75rem' }}>{progress}</div>}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ color: '#aaa', fontSize: '0.85rem', marginBottom: '1rem' }}>
        {unlocked.length} / {ACHIEVEMENTS.length} 解除済み
      </div>
      <GameTitle as="h2" style={{ fontSize: '1.4rem', marginBottom: '12px' }}>戦績</GameTitle>
      <PlayerRecordPanel record={record} totalWins={getUnlockState().totalWins} />
      <StartButton onClick={onBack}>BACK</StartButton>
    </MenuCard>
  );
};
