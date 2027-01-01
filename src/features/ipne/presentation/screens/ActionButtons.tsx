/**
 * タッチ操作の「攻撃」「回避」「技」ボタン（左手で動き、右手で押す）
 */
import React from 'react';
import { ActionButton, ActionButtonArea, ActionButtonColumn, AttackButton } from './ActionControls.styles';

interface ActionButtonsProps {
  isDashReady: boolean;
  isSkillReady: boolean;
  onDash: () => void;
  onSkill: () => void;
  isAttackReady: boolean;
  onAttackPress: () => void;
  onAttackRelease: () => void;
}

export const ActionButtons: React.FC<ActionButtonsProps> = ({
  isDashReady, isSkillReady, onDash, onSkill, isAttackReady, onAttackPress, onAttackRelease,
}) => {
  // 指が触れた瞬間に出す（離すまで待つと、見切りに間に合わない）
  const press = (action: () => void) => (e: React.PointerEvent) => {
    e.preventDefault();
    action();
  };
  return (
    <ActionButtonArea>
      <ActionButtonColumn>
        <ActionButton $ready={isSkillReady} $accent="#ffb562" aria-label="技" aria-disabled={!isSkillReady} onPointerDown={press(onSkill)}>
          技
        </ActionButton>
        <ActionButton $ready={isDashReady} $accent="#7ce8d6" aria-label="回避" aria-disabled={!isDashReady} onPointerDown={press(onDash)}>
          回避
        </ActionButton>
      </ActionButtonColumn>
      <AttackButton
        $ready={isAttackReady}
        aria-label="攻撃"
        onPointerDown={press(onAttackPress)}
        onPointerUp={onAttackRelease}
        onPointerLeave={onAttackRelease}
        onPointerCancel={onAttackRelease}
      >
        攻撃
      </AttackButton>
    </ActionButtonArea>
  );
};
