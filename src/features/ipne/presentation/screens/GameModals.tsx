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
  PerkChoice,
  PerkDescription,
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
import { Player, PlayerClass, PlayerClassValue, UpgradeId } from '../../domain/types/player';
import { ClassBest } from '../../domain/types/game-state';
import { formatTimeShort } from '../../application/services/timer-service';
import { ACTION_RULES, DODGE_RULES, KEY_RULES, LAYER_RULES, MAP_RULES, SURVEY_RULES } from '../../domain/config/guide';
import { CLASS_CONFIGS } from '../../domain/value-objects/player-class';
import { OwnedPerks } from './OwnedPerks';
import { COMBO_BONUS_TEXT, findPerk, getClassPerks } from '../../domain/services/upgrade-service';
import { LEVEL_UP_CHOICES } from '../../domain/services/progression-service';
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
              <span>専用の特性: {getClassPerks(PlayerClass.WARRIOR).map(({ name }) => name).join('・')}</span>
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
              <span>専用の特性: {getClassPerks(PlayerClass.THIEF).map(({ name }) => name).join('・')}</span>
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

/** 強化の候補1つ（能力値は変化する値、特性は効果を添える） */
const UpgradeChoice: React.FC<{ player: Player; id: UpgradeId; onChoose: (id: UpgradeId) => void }> = ({
  player,
  id,
  onChoose,
}) => {
  const perk = findPerk(id);
  if (perk) {
    return (
      <PerkChoice onClick={() => onChoose(id)}>
        <LevelUpChoiceLabel>
          特性「{perk.name}」{perk.exclusiveTo && `（${CLASS_CONFIGS[perk.exclusiveTo].name}専用）`}
        </LevelUpChoiceLabel>
        <PerkDescription>{perk.description}</PerkDescription>
      </PerkChoice>
    );
  }
  const choice = LEVEL_UP_CHOICES.find(({ stat }) => stat === id);
  if (!choice) return null;
  const current = player.stats[choice.stat];
  return (
    <LevelUpChoice onClick={() => onChoose(id)}>
      <LevelUpChoiceLabel>{choice.description}</LevelUpChoiceLabel>
      <LevelUpChoiceValue>
        {`${formatStatValue(current)} → ${formatStatValue(current + choice.increase)}`}
      </LevelUpChoiceValue>
    </LevelUpChoice>
  );
};

/**
 * レベルアップオーバーレイコンポーネント（抽選された候補から1つ選ぶ）
 */
export const LevelUpOverlayComponent: React.FC<{
  player: Player;
  pendingPoints: number;
  offer: readonly UpgradeId[];
  onChoose: (id: UpgradeId) => void;
  onClose: () => void;
}> = ({ player, pendingPoints, offer, onChoose, onClose }) => (
  <LevelUpOverlay>
    <LevelUpTitle>レベルアップ</LevelUpTitle>
    <LevelUpSubtitle>強化を1つ選んでください</LevelUpSubtitle>
    {pendingPoints > 1 && (
      <RemainingPointsText>残りポイント: {pendingPoints}</RemainingPointsText>
    )}
    <LevelUpChoicesContainer>
      {offer.map(id => <UpgradeChoice key={id} player={player} id={id} onChoose={onChoose} />)}
    </LevelUpChoicesContainer>
    <OwnedPerks player={player} />
    <LevelUpCloseButton onClick={onClose}>後で選ぶ</LevelUpCloseButton>
  </LevelUpOverlay>
);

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
            <HelpKey>Space / 攻撃</HelpKey>
            <HelpKeyDescription>攻撃（押したまま方向を入れると、動かずに向きだけ変更）</HelpKeyDescription>
          </HelpKeyItem>
          <HelpKeyItem>
            <HelpKey>Shift / Q / 回避</HelpKey>
            <HelpKeyDescription>押している方向（なければ向いている方向）へ回避</HelpKeyDescription>
          </HelpKeyItem>
          <HelpKeyItem>
            <HelpKey>E / 技</HelpKey>
            <HelpKeyDescription>気力が満タンのとき、職業の技（戦士は旋風斬り、盗賊は影走り）</HelpKeyDescription>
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
        {[...KEY_RULES, ...DODGE_RULES, ...ACTION_RULES, ...SURVEY_RULES, ...LAYER_RULES, ...MAP_RULES].map(rule => <GuideText key={rule}>{rule}</GuideText>)}
        <GuideText>
          敵を倒すとレベルが上がり、「★ 強化」で3つの候補から1つ選べます。候補は毎回変わり、職業専用の特性もあります。
          {COMBO_BONUS_TEXT}
         全ステージを突破したときのタイムで評価が決まります（調査1件につき20秒を差し引きます）。
          ヘルプ・強化の選択・一時停止の間は、敵もタイムも止まります。
        </GuideText>
      </HelpSection>

      <HelpCloseButton onClick={onClose}>閉じる</HelpCloseButton>
      <HelpHint>画面外をクリックしても閉じられます</HelpHint>
    </HelpContainer>
  </HelpOverlayStyled>
);
