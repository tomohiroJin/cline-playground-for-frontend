/**
 * キー操作の早見（マウスとキーボードで遊ぶ広い画面の、右の欄に出す）
 */
import React from 'react';
import { canUseSkill, SKILLS } from '../../domain/services/skill-service';
import type { Player } from '../../domain/types/player';
import { KeyGuideList, KeyGuideRow } from './GameHUD.styles';

export const KeyGuide: React.FC<{ player: Player; now: number }> = ({ player, now }) => (
  <KeyGuideList aria-label="キー操作">
    <KeyGuideRow $ready><kbd>Space</kbd>攻撃</KeyGuideRow>
    <KeyGuideRow $ready={now >= player.dashCooldownUntil}><kbd>Shift</kbd>回避</KeyGuideRow>
    <KeyGuideRow $ready={canUseSkill(player)}><kbd>E</kbd>{SKILLS[player.playerClass].name}</KeyGuideRow>
  </KeyGuideList>
);
