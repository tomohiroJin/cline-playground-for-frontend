import React, { useCallback, useEffect, useRef } from 'react';
import { CONTENT } from '../../domain/content';
import type { ToolType } from '../../domain/types';
import { HIDE_SPOT_COLOR } from '../hide-spot-color';
import {
  ActionButtons,
  ButtonCaption,
  ControlsContainer,
  ControlBtn,
  MoveButtons,
} from '../styles/game.styles';

interface ControlsProps {
  keysRef: React.RefObject<Record<string, boolean>>;
  hiding: boolean;
  /** 隠れ場所の中にいるか（隠れるボタンの点灯表示に使う） */
  canHide: boolean;
  energy: number;
  stamina: number;
  /** スプリント中か（走るボタンの点灯表示に使う） */
  sprinting: boolean;
  /** 手に持っている道具（ボタンの絵と名前に使う） */
  tool?: ToolType;
  /** 加速効果中か（ボタン点灯表示に使う） */
  boostActive: boolean;
  /** 小石の所持数（ボタンのラベル・活性表示に使う） */
  stones: number;
  /** 小石を投げる（1回押すごとに1個） */
  onThrowStone: () => void;
}

/**
 * 押している間だけキーが立つボタンの反応。指がボタンの外へ出たら離したとみなす。
 * 押したままボタンごと消えたときも、動き続けないよう離したことにする
 */
const useHoldKey = (keysRef: ControlsProps['keysRef']) => {
  const heldRef = useRef(new Set<string>());
  const releaseAll = useCallback(
    () => heldRef.current.forEach(key => { keysRef.current[key] = false; }),
    [keysRef]
  );
  useEffect(() => releaseAll, [releaseAll]);

  return (key: string) => {
    const set = (pressed: boolean) => (e: React.PointerEvent) => {
      e.preventDefault();
      keysRef.current[key] = pressed;
      if (pressed) heldRef.current.add(key);
      else heldRef.current.delete(key);
    };
    return { onPointerDown: set(true), onPointerUp: set(false), onPointerLeave: set(false) };
  };
};

/** 移動ボタン。上段が横移動と前進、下段が旋回と後退 */
const MOVE_BUTTONS = [
  { key: 'a', icon: '⇦', caption: '横へ', label: '左へ横移動' },
  { key: 'w', icon: '▲', caption: undefined, label: '前へ進む' },
  { key: 'd', icon: '⇨', caption: '横へ', label: '右へ横移動' },
  { key: 'turnleft', icon: '◀', caption: '向き', label: '左を向く' },
  { key: 's', icon: '▼', caption: undefined, label: '後ろへ下がる' },
  { key: 'turnright', icon: '▶', caption: '向き', label: '右を向く' },
] as const;

export const Controls: React.FC<ControlsProps> = ({
  keysRef,
  hiding,
  canHide,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  energy,
  stamina,
  sprinting,
  tool,
  boostActive,
  stones,
  onThrowStone,
}) => {
  const holdKey = useHoldKey(keysRef);
  return (
    <ControlsContainer data-testid="controls">
      <MoveButtons>
        {MOVE_BUTTONS.map(({ key, icon, caption, label }) => (
          <ControlBtn key={key} $variant="dpad" aria-label={label} {...holdKey(key)}>
            {icon}
            {caption && <ButtonCaption>{caption}</ButtonCaption>}
          </ControlBtn>
        ))}
      </MoveButtons>

      <ActionButtons>
        <ControlBtn
          $variant="shift"
          {...holdKey('shift')}
          style={{
            backgroundColor: sprinting ? '#16a34a' : stamina > 10 ? 'rgba(21, 128, 61, 0.9)' : undefined,
            boxShadow: sprinting ? '0 0 12px #4ade80' : undefined,
          }}
        >
          {sprinting ? '💨 走行中!' : '🏃 走る'}
        </ControlBtn>
        <ControlBtn
          $variant="action"
          {...holdKey(' ')}
          style={{
            backgroundColor: hiding ? '#1d4ed8' : undefined,
            borderColor: hiding || canHide ? HIDE_SPOT_COLOR : undefined,
            boxShadow: canHide ? `0 0 12px ${HIDE_SPOT_COLOR}` : undefined,
            color: hiding || canHide ? undefined : '#9ca3af',
          }}
        >
          <div style={{ fontSize: '1.25rem' }}>{hiding ? '🙈' : '👁️'}</div>
          <div style={{ fontSize: '0.75rem' }}>{hiding ? '隠れ中' : '隠れる'}</div>
        </ControlBtn>
        <ControlBtn
          $variant="action"
          {...holdKey('e')}
          style={{
            backgroundColor: boostActive ? '#b45309' : tool ? 'rgba(180, 83, 9, 0.9)' : undefined,
            boxShadow: boostActive ? '0 0 12px #fbbf24' : undefined,
          }}
        >
          <div style={{ fontSize: '1.25rem' }}>{boostActive ? '⚡' : tool ? CONTENT.items[tool].emoji : '✋'}</div>
          <div style={{ fontSize: '0.75rem' }}>{boostActive ? '加速中!' : tool ? CONTENT.items[tool].name : '道具なし'}</div>
        </ControlBtn>
        <ControlBtn
          $variant="action"
          onPointerDown={e => {
            e.preventDefault();
            onThrowStone();
          }}
          style={{ backgroundColor: stones > 0 ? 'rgba(87, 83, 78, 0.95)' : undefined }}
        >
          <div style={{ fontSize: '1.25rem' }}>🪨</div>
          <div style={{ fontSize: '0.75rem' }}>{`小石 x${stones}`}</div>
        </ControlBtn>
      </ActionButtons>
    </ControlsContainer>
  );
};
