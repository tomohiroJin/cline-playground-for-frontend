// 分岐ルート選択画面（spec §8 / Phase 3.1）
//
// 分岐ステージで Stage.branch.a / Stage.branch.b を選択させる。
// キーボードは矢印で移動、Enter で確定、Esc で戻る。タップではルートを選んで CONFIRM。

import React, { useState, useEffect, useRef } from 'react';
import styled from 'styled-components';
import type { Stage, Branch, BranchSide } from '../../../domain/race/stage';
import { getBestRecord, type StageRecord } from '../../../domain/race/campaign-progress';
import { rankGlyph } from '../../../domain/race/rank';
import { formatTimeMS } from '../../../domain/race/time-format';
import { Overlay, Panel, LargeTitle, PrimaryButton, TOKENS, focusRingStyle } from './campaign-styles';

const SIDES: readonly BranchSide[] = ['a', 'b'];

const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 16px 0;
`;

const BranchButton = styled.button<{ $selected: boolean }>`
  background: ${(p) => (p.$selected ? TOKENS.textPrimary : 'transparent')};
  color: ${(p) => (p.$selected ? TOKENS.bgPrimary : TOKENS.textPrimary)};
  border: 2px solid ${TOKENS.textPrimary};
  font-family: ${TOKENS.fontEnPixel};
  font-size: 14px;
  padding: 12px 24px;
  cursor: pointer;
  min-width: 240px;
  min-height: 44px;
  ${focusRingStyle}
`;

const Best = styled.div`
  font-size: 11px;
  margin-top: 6px;
  opacity: 0.8;
`;

const StageHeader = styled.p`
  font-family: ${TOKENS.fontEnPixel};
  font-size: 16px;
  margin: 0 0 8px;
  color: ${TOKENS.textSecondary};
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
`;

const Hint = styled.div`
  font-family: ${TOKENS.fontEnPixel};
  font-size: 11px;
  color: ${TOKENS.textSecondary};
  margin-top: 12px;
`;

export interface BranchSelectScreenProps {
  readonly stage: Stage;
  readonly defaultChoice?: BranchSide;
  /** ルートごとのベストを出すための記録（任意） */
  readonly record?: StageRecord;
  readonly onConfirm: (choice: BranchSide, branch: Branch) => void;
  readonly onCancel?: () => void;
}

export const BranchSelectScreen: React.FC<BranchSelectScreenProps> = ({
  stage,
  defaultChoice = 'a',
  record,
  onConfirm,
  onCancel,
}) => {
  const [selected, setSelected] = useState<BranchSide>(defaultChoice);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // ステージセレクトで押した Enter が、この画面が開いた直後にここへも届く。
      // 処理済みのキーと押しっぱなしの繰り返しでは、ルートを決めない
      if (e.defaultPrevented || e.repeat) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        setSelected('a');
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        setSelected('b');
      } else if (e.key === 'Enter' || e.key === ' ') {
        // BACK に合わせている時は、そのボタンの操作に任せる
        if (cancelRef.current !== null && e.target === cancelRef.current) return;
        e.preventDefault();
        if (!stage.branch) return;
        onConfirm(selected, stage.branch[selected]);
      } else if (e.key === 'Escape' && onCancel) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [stage, selected, onConfirm, onCancel]);

  const { branch } = stage;
  if (!branch) return null;

  return (
    <Overlay role="dialog" aria-label="ルート選択">
      <Panel>
        <StageHeader>{stage.numberLabel}</StageHeader>
        <LargeTitle>{stage.title}</LargeTitle>
        <Stack>
          {SIDES.map((side) => {
            const best = record && getBestRecord(record, side);
            const name = side.toUpperCase();
            return (
              <BranchButton
                key={side}
                $selected={selected === side}
                aria-pressed={selected === side}
                onClick={() => setSelected(side)}
                onFocus={() => setSelected(side)}
                onDoubleClick={() => onConfirm(side, branch[side])}
                aria-label={`${name} ルート: ${branch[side].label}`}
              >
                {name}: {branch[side].label}
                {record && (
                  <Best>BEST {best ? `${formatTimeMS(best.bestTimeSec)} ${rankGlyph(best.rank)}` : '--:--'}</Best>
                )}
              </BranchButton>
            );
          })}
        </Stack>
        <Actions>
          <PrimaryButton onClick={() => onConfirm(selected, branch[selected])}>CONFIRM</PrimaryButton>
          {onCancel && <PrimaryButton ref={cancelRef} onClick={onCancel}>BACK</PrimaryButton>}
        </Actions>
        <Hint>矢印で選択 / Enter で決定 / 記録はルートごとに残ります</Hint>
      </Panel>
    </Overlay>
  );
};
