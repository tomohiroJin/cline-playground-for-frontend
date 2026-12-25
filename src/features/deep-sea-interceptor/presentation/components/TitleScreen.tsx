// ============================================================================
// Deep Sea Interceptor - タイトル画面
// ============================================================================

import React, { useState } from 'react';
import { DIFFICULTY_CONFIG } from '../../domain/constants';
import { loadAchievements } from '../../infrastructure/achievement-storage';
import type { Difficulty, WeaponType } from '../../domain/types';
import { Button, FullScreenOverlay, GameSubTitle, GameTitle, InfoBox, SmallButton } from '../DeepSeaInterceptorGame.styles';
import { WEAPON_INFO } from '../weapon-info';
import Dialog from './Dialog';
import AchievementList from './AchievementList';
import HowToPlay, { ControlsTable } from './HowToPlay';

interface TitleScreenProps {
  selectedWeapon: WeaponType;
  onSelectWeapon: (weapon: WeaponType) => void;
  selectedDifficulty: Difficulty;
  onSelectDifficulty: (difficulty: Difficulty) => void;
  testMode: boolean;
  highScore: number;
  onStart: () => void;
}

/** タイトル画面。武器と難易度を選んで始める */
export default function TitleScreen({
  selectedWeapon,
  onSelectWeapon,
  selectedDifficulty,
  onSelectDifficulty,
  testMode,
  highScore,
  onStart,
}: TitleScreenProps) {
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  /** 開いた時に読んだ、解除した実績。閉じているときは null */
  const [unlockedIds, setUnlockedIds] = useState<readonly string[] | null>(null);

  return (
    <>
      <FullScreenOverlay $bg="linear-gradient(180deg,#0a1a2a,#020810)">
        <GameTitle>深海迎撃</GameTitle>
        <GameSubTitle>DEEP SEA INTERCEPTOR</GameSubTitle>

        {/* 武器選択 */}
        <div style={{ width: '80%', marginBottom: 20 }}>
          <div style={{ fontSize: 18, color: '#8ac', marginBottom: 10 }}>WEAPON SELECT</div>
          {(Object.keys(WEAPON_INFO) as WeaponType[]).map(w => (
            <div
              key={w}
              onClick={() => onSelectWeapon(w)}
              style={{
                padding: '10px 18px',
                marginBottom: 8,
                borderRadius: 8,
                border: `2px solid ${selectedWeapon === w ? '#4a9acf' : '#334'}`,
                background: selectedWeapon === w ? 'rgba(40,80,120,0.5)' : 'rgba(0,20,40,0.4)',
                cursor: 'pointer',
                fontSize: 18,
              }}
            >
              <span style={{ color: selectedWeapon === w ? '#6cf' : '#888' }}>
                {selectedWeapon === w ? '●' : '○'}{' '}
              </span>
              <strong>{WEAPON_INFO[w].name}</strong>
              <span style={{ color: '#888', marginLeft: 10 }}>{WEAPON_INFO[w].description}</span>
            </div>
          ))}
        </div>

        {/* 難易度選択 */}
        <div style={{ width: '80%', marginBottom: 20 }}>
          <div style={{ fontSize: 18, color: '#8ac', marginBottom: 10 }}>DIFFICULTY</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {(Object.keys(DIFFICULTY_CONFIG) as Difficulty[]).map(d => (
              <div
                key={d}
                onClick={() => onSelectDifficulty(d)}
                style={{
                  flex: 1,
                  padding: '10px 8px',
                  borderRadius: 8,
                  border: `2px solid ${selectedDifficulty === d ? '#4a9acf' : '#334'}`,
                  background:
                    selectedDifficulty === d ? 'rgba(40,80,120,0.5)' : 'rgba(0,20,40,0.4)',
                  cursor: 'pointer',
                  fontSize: 16,
                  textAlign: 'center',
                }}
              >
                <div style={{ color: selectedDifficulty === d ? '#6cf' : '#aaa' }}>
                  {DIFFICULTY_CONFIG[d].label}
                </div>
              </div>
            ))}
          </div>
        </div>

        <Button $primary onClick={onStart}>
          START GAME
        </Button>
        <InfoBox>
          <ControlsTable />
          <div style={{ marginTop: 8, textAlign: 'center' }}>
            <SmallButton type="button" onClick={() => setIsHelpOpen(true)}>
              遊び方（スコア・アイテム）
            </SmallButton>
          </div>
        </InfoBox>
        {testMode && (
          <div style={{
            marginTop: 16,
            padding: '8px 24px',
            background: 'rgba(255,200,0,0.2)',
            border: '2px solid #fc0',
            borderRadius: 8,
            color: '#fc0',
            fontSize: 20,
            fontWeight: 'bold',
            textShadow: '0 0 10px #fa0',
            animation: 'blink 1s infinite',
          }}>
            TEST MODE ACTIVATED
          </div>
        )}
        <div style={{ marginTop: 20, fontSize: 20, color: '#aaa' }}>
          HIGH SCORE: {highScore}
        </div>
        <SmallButton
          type="button"
          style={{ marginTop: 12 }}
          onClick={() => setUnlockedIds(loadAchievements().unlockedIds)}
        >
          実績を見る
        </SmallButton>
      </FullScreenOverlay>
      {unlockedIds && (
        <Dialog title="実績" primaryLabel="閉じる" onPrimary={() => setUnlockedIds(null)}>
          <AchievementList unlockedIds={unlockedIds} />
        </Dialog>
      )}
      {isHelpOpen && (
        <Dialog title="遊び方" primaryLabel="閉じる" onPrimary={() => setIsHelpOpen(false)}>
          <HowToPlay />
        </Dialog>
      )}
    </>
  );
}
