/**
 * ゲームモーダルコンポーネント群
 * ClassSelectScreen, LevelUpOverlayComponent, HelpOverlayComponent, EffectEvent型
 */
import React, { useState } from 'react';
import {
  Overlay,
  ClassSelectContainer,
  ClassSelectTitle,
  ClassCardsContainer,
  ClassCard,
  ClassName,
  ClassDescription,
  ClassStats,
  ClassBestText,
  ClassSelectButton,
  LevelUpOverlay,
  LevelUpTitle,
  LevelUpSubtitle,
  LevelUpChoicesContainer,
  LevelUpChoice,
  LevelUpChoiceLabel,
  LevelUpChoiceValue,
  LevelUpCloseButton,
  RemainingPointsText,
  HelpOverlay as HelpOverlayStyled,
  HelpContainer,
  HelpTitle,
  HelpSection,
  HelpSectionTitle,
  HelpKeyList,
  HelpKeyItem,
  HelpKey,
  HelpKeyDescription,
  HelpCloseButton,
  HelpHint,
  GuideText,
  ClassImage,
} from '../IpnePage.styles';
import { Player, PlayerClass, PlayerClassValue, StatTypeValue } from '../../domain/types/player';
import { ClassBest } from '../../domain/types/game-state';
import { formatTimeShort } from '../../application/services/timer-service';
import { KEY_RULES } from '../../domain/config/guide';
import { CLASS_CONFIGS } from '../../domain/value-objects/player-class';
import { LEVEL_UP_CHOICES, canChooseStat } from '../../domain/services/progression-service';
import type { EffectTypeValue } from '../effects/effect-types';
import warriorClassImg from '../../assets/images/ipne_class_warrior.webp';
import thiefClassImg from '../../assets/images/ipne_class_thief.webp';

/** 外部からキューイングされるエフェクトイベント */
export interface EffectEvent {
  type: EffectTypeValue;
  x: number;
  y: number;
  /** 敵タイプ（ENEMY_DEATH用） */
  enemyType?: string;
  /** コンボ倍率 */
  comboMultiplier?: number;
  /** パワーレベル（ATTACK_HIT用） */
  powerLevel?: number;
  /** エフェクトバリエーション（ENEMY_ATTACK用: melee/ranged/boss） */
  variant?: string;
  /** アイテム種類（ITEM_PICKUP用） */
  itemType?: string;
}

/** 職業カードに出す、これまでの記録 */
const ClassBestRecord: React.FC<{ best: ClassBest }> = ({ best: { fastest, deepest } }) => {
  if (!fastest && !deepest) return <ClassBestText>記録なし</ClassBestText>;
  return (
    <ClassBestText>
      {deepest && <span>最深到達: {deepest.cleared ? '全ステージ突破' : `STAGE ${deepest.stage}`}</span>}
      {fastest && (
        <span>
          {fastest.stagesCleared === undefined ? '旧版（1ステージ）の最速' : '最速'}: {formatTimeShort(fastest.time)}
          （{fastest.rating.toUpperCase()}）
        </span>
      )}
    </ClassBestText>
  );
};

/**
 * 職業選択画面コンポーネント（MVP3）
 */
export const ClassSelectScreen: React.FC<{
  onSelect: (playerClass: PlayerClassValue) => void;
  /** 職業ごとのこれまでの記録 */
  bests: Record<PlayerClassValue, ClassBest>;
}> = ({ onSelect, bests }) => {
  const [selectedClass, setSelectedClass] = useState<PlayerClassValue | null>(null);

  const handleConfirm = () => {
    if (selectedClass) {
      onSelect(selectedClass);
    }
  };

  return (
    <Overlay>
      <ClassSelectContainer>
        <ClassSelectTitle>職業を選択</ClassSelectTitle>
        <ClassCardsContainer>
          <ClassCard
            $classType="warrior"
            $selected={selectedClass === PlayerClass.WARRIOR}
            onClick={() => setSelectedClass(PlayerClass.WARRIOR)}
          >
            <ClassImage src={warriorClassImg} alt="戦士" />
            <ClassName>{CLASS_CONFIGS[PlayerClass.WARRIOR].name}</ClassName>
            <ClassDescription>
              耐久力と攻撃力が高く、正面突破スタイル。罠・特殊壁は触れて判明。
            </ClassDescription>
            <ClassStats>
              <span>HP: 20 / 攻撃力: 2</span>
              <span>攻撃速度: 速 / 回復+1</span>
            </ClassStats>
            <ClassBestRecord best={bests[PlayerClass.WARRIOR]} />
          </ClassCard>
          <ClassCard
            $classType="thief"
            $selected={selectedClass === PlayerClass.THIEF}
            onClick={() => setSelectedClass(PlayerClass.THIEF)}
          >
            <ClassImage src={thiefClassImg} alt="盗賊" />
            <ClassName>{CLASS_CONFIGS[PlayerClass.THIEF].name}</ClassName>
            <ClassDescription>
              移動速度が高く、罠を避けて進むスタイル。罠・特殊壁がうっすら見える。
            </ClassDescription>
            <ClassStats>
              <span>HP: 12 / 攻撃力: 1</span>
              <span>移動速度: 速 / 罠視認: ○</span>
            </ClassStats>
            <ClassBestRecord best={bests[PlayerClass.THIEF]} />
          </ClassCard>
        </ClassCardsContainer>
        <ClassSelectButton $disabled={!selectedClass} onClick={handleConfirm}>
          この職業で開始
        </ClassSelectButton>
      </ClassSelectContainer>
    </Overlay>
  );
};

/**
 * 能力値の表示用フォーマット（小数第1位に丸める）
 *
 * attackSpeed は小数のため、表示時のインライン加算（例: 0.8 + (-0.1) = 0.7000000000000001）で
 * 浮動小数誤差が出る。丸めて常にクリーンな表示にする。整数の能力値はそのまま整数で表示される。
 */
const formatStatValue = (value: number): number => Math.round(value * 10) / 10;

/**
 * レベルアップオーバーレイコンポーネント（MVP3、ポイント制対応）
 */
export const LevelUpOverlayComponent: React.FC<{
  player: Player;
  pendingPoints: number;
  onChoose: (stat: StatTypeValue) => void;
  onClose: () => void;
}> = ({ player, pendingPoints, onChoose, onClose }) => {
  const choices = LEVEL_UP_CHOICES.map(choice => ({
    ...choice,
    canChoose: canChooseStat(player.stats, choice.stat),
    currentValue: player.stats[choice.stat as keyof typeof player.stats],
  }));

  return (
    <LevelUpOverlay>
      <LevelUpTitle>🎉 レベルアップ！</LevelUpTitle>
      <LevelUpSubtitle>強化する能力を選んでください</LevelUpSubtitle>
      {pendingPoints > 1 && (
        <RemainingPointsText>残りポイント: {pendingPoints}</RemainingPointsText>
      )}
      <LevelUpChoicesContainer>
        {choices.map(choice => (
          <LevelUpChoice
            key={choice.stat}
            $disabled={!choice.canChoose}
            onClick={() => choice.canChoose && onChoose(choice.stat)}
          >
            <LevelUpChoiceLabel>{choice.description}</LevelUpChoiceLabel>
            <LevelUpChoiceValue $disabled={!choice.canChoose}>
              {choice.canChoose
                ? `${formatStatValue(choice.currentValue)} → ${formatStatValue(choice.currentValue + choice.increase)}`
                : '上限'}
            </LevelUpChoiceValue>
          </LevelUpChoice>
        ))}
      </LevelUpChoicesContainer>
      <LevelUpCloseButton onClick={onClose}>後で選ぶ</LevelUpCloseButton>
    </LevelUpOverlay>
  );
};

/**
 * ヘルプオーバーレイコンポーネント（MVP4）
 */
export const HelpOverlayComponent: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <HelpOverlayStyled onClick={onClose}>
    <HelpContainer onClick={e => e.stopPropagation()}>
      <HelpTitle>操作方法</HelpTitle>

      <HelpSection>
        <HelpSectionTitle>移動</HelpSectionTitle>
        <HelpKeyList>
          <HelpKeyItem>
            <HelpKey>W A S D</HelpKey>
            <HelpKeyDescription>上/左/下/右に移動</HelpKeyDescription>
          </HelpKeyItem>
          <HelpKeyItem>
            <HelpKey>↑ ← ↓ →</HelpKey>
            <HelpKeyDescription>矢印キーでも移動可能</HelpKeyDescription>
          </HelpKeyItem>
          <HelpKeyItem>
            <HelpKey>▲◀▼▶</HelpKey>
            <HelpKeyDescription>タッチ操作では画面のボタンで移動</HelpKeyDescription>
          </HelpKeyItem>
        </HelpKeyList>
      </HelpSection>

      <HelpSection>
        <HelpSectionTitle>アクション</HelpSectionTitle>
        <HelpKeyList>
          <HelpKeyItem>
            <HelpKey>Space / ATK</HelpKey>
            <HelpKeyDescription>攻撃（押したまま方向を入れると、動かずに向きだけ変更）</HelpKeyDescription>
          </HelpKeyItem>
          <HelpKeyItem>
            <HelpKey>M</HelpKey>
            <HelpKeyDescription>マップ表示切替（小窓→全画面→非表示）</HelpKeyDescription>
          </HelpKeyItem>
          <HelpKeyItem>
            <HelpKey>H</HelpKey>
            <HelpKeyDescription>このヘルプを表示/非表示</HelpKeyDescription>
          </HelpKeyItem>
          <HelpKeyItem>
            <HelpKey>Esc / ❚❚</HelpKey>
            <HelpKeyDescription>一時停止（開いている画面があれば閉じる）</HelpKeyDescription>
          </HelpKeyItem>
        </HelpKeyList>
      </HelpSection>

      <HelpSection>
        <HelpSectionTitle>ゲームの目的</HelpSectionTitle>
        <GuideText>迷宮を探索し、鍵を手に入れてゴールへ。全5ステージの突破が目標です。</GuideText>
        {KEY_RULES.map(rule => <GuideText key={rule}>{rule}</GuideText>)}
        <GuideText>
          敵を倒すとレベルが上がり、「★ 強化」で能力を選べます。全ステージを突破したときのタイムで評価が決まります。
          ヘルプ・強化の選択・一時停止の間は、敵もタイムも止まります。
        </GuideText>
      </HelpSection>

      <HelpCloseButton onClick={onClose}>閉じる</HelpCloseButton>
      <HelpHint>画面外をクリックしても閉じられます</HelpHint>
    </HelpContainer>
  </HelpOverlayStyled>
);
