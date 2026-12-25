import React from 'react';
import styled, { keyframes } from 'styled-components';
import { Difficulty, FieldConfig } from '../../domain/types';
import { FIELDS, DIFFICULTY_OPTIONS, DIFFICULTY_LABELS, WIN_SCORE_OPTIONS } from '../../domain/config';
import { getLockedItemGuides, selectMatchItems, UnlockState, UNLOCK_CONDITIONS } from '../../domain/unlock';
import {
  MenuCard,
  GameTitle,
  OptionContainer,
  OptionTitle,
  ButtonGroup,
  ModeButton,
  StartButton,
  MenuButton,
} from '../styles';

// バッジのパルスアニメーション（1.5秒周期）
const badgePulse = keyframes`
  0%, 100% { transform: scale(1.0); }
  50% { transform: scale(1.15); }
`;

// キャラクターボタンのラッパー（バッジ配置用）
const CharacterButtonWrapper = styled.div`
  position: relative;
  width: 100%;
  margin-top: 10px;
`;

// キャラクターボタン（紫系グラデーション）
const CharacterButton = styled(StartButton)`
  background: linear-gradient(135deg, #9b59b6, #8e44ad);
  margin-top: 0;
`;

// 2P 対戦ボタン（オレンジ系グラデーション）
const TwoPlayerButton = styled(StartButton)`
  background: linear-gradient(135deg, #e67e22, #d35400);
  margin-top: 10px;
`;

// ペアマッチボタン（緑系グラデーション）
const PairMatchButton = styled(StartButton)`
  background: linear-gradient(135deg, #27ae60, #2ecc71);
  margin-top: 10px;
`;

// 通知バッジ（赤丸 + 白文字）
const NotificationBadge = styled.span`
  position: absolute;
  top: -6px;
  right: -6px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #e74c3c;
  color: white;
  font-size: 0.7rem;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: ${badgePulse} 1.5s ease-in-out infinite;
`;

// 難易度の並び（スマホ幅では余白を詰め、名前を折り返さずに横一列へ収める）
const DifficultyGroup = styled(ButtonGroup)`
  > button {
    white-space: nowrap;
  }

  @media (max-width: 480px) {
    gap: 6px;

    > button {
      flex: 1 1 auto;
      padding: 10px 4px;
    }
  }
`;

// 試合に出るアイテムの並び
const ItemList = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px 14px;
  color: var(--text-primary);
  font-size: 0.85rem;
`;

// 解放条件の文字（フィールドとアイテムで共通）
const UnlockHint = styled.div`
  font-size: 0.7rem;
  color: #b4b4b4;
  margin-top: 4px;
  text-align: center;
`;

// アイテムの解放条件（1行に1つ。語の途中で折り返さない）
const ItemUnlockHint = styled(UnlockHint)`
  word-break: keep-all;
  overflow-wrap: anywhere;
`;

type TitleScreenProps = {
  diff: Difficulty;
  setDiff: (d: Difficulty) => void;
  field: FieldConfig;
  setField: (f: FieldConfig) => void;
  winScore: number;
  setWinScore: (s: number) => void;
  highScore: number;
  onStart: () => void;
  onStoryClick?: () => void;
  onShowAchievements?: () => void;
  onHelpClick?: () => void;
  onSettingsClick?: () => void;
  onDailyChallengeClick?: () => void;
  onCharacterDexClick?: () => void;
  onTwoPlayerClick?: () => void;
  onPairMatchClick?: () => void;
  newUnlockCount?: number;
  unlockState?: UnlockState;
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  diff,
  setDiff,
  field,
  setField,
  winScore,
  setWinScore,
  highScore,
  onStart,
  onStoryClick,
  onShowAchievements,
  onHelpClick,
  onSettingsClick,
  onDailyChallengeClick,
  onCharacterDexClick,
  onTwoPlayerClick,
  onPairMatchClick,
  newUnlockCount,
  unlockState,
}) => (
  <MenuCard>
    <GameTitle>🏒 Air Hockey</GameTitle>

    <OptionContainer>
      <OptionTitle>Difficulty</OptionTitle>
      <DifficultyGroup>
        {DIFFICULTY_OPTIONS.map(d => (
          <ModeButton key={d} onClick={() => setDiff(d)} $selected={diff === d}>
            {DIFFICULTY_LABELS[d]}
          </ModeButton>
        ))}
      </DifficultyGroup>
    </OptionContainer>

    <OptionContainer>
      <OptionTitle>Field</OptionTitle>
      <ButtonGroup>
        {FIELDS.map(f => {
          const isLocked = unlockState && !unlockState.unlockedFields.includes(f.id);
          const unlockCond = UNLOCK_CONDITIONS.find(c => c.type === 'field' && c.targetId === f.id);
          const tooltip = isLocked && unlockCond ? `🔒 ${unlockCond.description}` : f.name;
          return (
            <ModeButton
              key={f.id}
              onClick={() => !isLocked && setField(f)}
              $selected={field.id === f.id}
              style={isLocked ? { opacity: 0.4, cursor: 'not-allowed' } : undefined}
              title={tooltip}
            >
              {isLocked ? `🔒` : f.name}
            </ModeButton>
          );
        })}
      </ButtonGroup>
      {/* ロック中フィールドの解放条件を表示 */}
      {unlockState && FIELDS.some(f => !unlockState.unlockedFields.includes(f.id)) && (
        <UnlockHint>
          {FIELDS.filter(f => !unlockState.unlockedFields.includes(f.id)).map(f => {
            const cond = UNLOCK_CONDITIONS.find(c => c.type === 'field' && c.targetId === f.id);
            return cond ? `${f.name}: ${cond.description}` : '';
          }).filter(Boolean).join(' / ')}
        </UnlockHint>
      )}
    </OptionContainer>

    {unlockState && (
      <OptionContainer>
        <OptionTitle>Items</OptionTitle>
        <ItemList>
          {selectMatchItems(unlockState, false).map(item => (
            <span key={item.id}>{item.icon} {item.name}</span>
          ))}
        </ItemList>
        {/* まだ出ないアイテムの解放条件を表示 */}
        {getLockedItemGuides(unlockState).map(guide => (
          <ItemUnlockHint key={guide.id}>🔒 {guide.name}: {guide.condition}</ItemUnlockHint>
        ))}
      </OptionContainer>
    )}

    <OptionContainer>
      <OptionTitle>Win Score</OptionTitle>
      <ButtonGroup>
        {WIN_SCORE_OPTIONS.map(s => (
          <ModeButton key={s} onClick={() => setWinScore(s)} $selected={winScore === s}>
            {s}
          </ModeButton>
        ))}
      </ButtonGroup>
    </OptionContainer>

    <StartButton onClick={onStart} data-testid="btn-free-battle">フリー対戦</StartButton>

    {onStoryClick && (
      <StartButton
        onClick={onStoryClick}
        style={{ background: 'linear-gradient(135deg, #ff6b6b, #ee5a24)', marginTop: '10px' }}
      >
        ストーリー
      </StartButton>
    )}

    {onCharacterDexClick && (
      <CharacterButtonWrapper>
        <CharacterButton onClick={onCharacterDexClick}>
          キャラクター
        </CharacterButton>
        {newUnlockCount != null && newUnlockCount > 0 && (
          <NotificationBadge data-testid="character-badge">
            {newUnlockCount}
          </NotificationBadge>
        )}
      </CharacterButtonWrapper>
    )}

    {onTwoPlayerClick && (
      <TwoPlayerButton onClick={onTwoPlayerClick}>
        2P 対戦
      </TwoPlayerButton>
    )}

    {onPairMatchClick && (
      <PairMatchButton onClick={onPairMatchClick}>
        ペアマッチ
      </PairMatchButton>
    )}

    <div style={{ color: 'var(--accent-color)', fontWeight: 'bold', marginTop: '1rem' }}>
      Best Margin: {highScore > 0 ? '+' + highScore : highScore}
    </div>
    <div style={{ display: 'flex', gap: '8px', marginTop: '0.5rem', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
      {onDailyChallengeClick && (
        <MenuButton onClick={onDailyChallengeClick}>Daily Challenge</MenuButton>
      )}
      {onShowAchievements && (
        <MenuButton onClick={onShowAchievements}>実績</MenuButton>
      )}
      {onHelpClick && (
        <MenuButton onClick={onHelpClick}>?</MenuButton>
      )}
      {onSettingsClick && (
        <MenuButton onClick={onSettingsClick}>&#9881;</MenuButton>
      )}
    </div>
  </MenuCard>
);
