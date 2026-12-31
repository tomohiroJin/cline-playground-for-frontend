/**
 * 回避と技の操作（キーボード・タッチ）のテスト
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { GAME_BALANCE } from '../../domain/config/game-balance';
import { createPlayer } from '../../domain/entities/player';
import { INITIAL_MOVEMENT_STATE } from '../../domain/services/movement-service';
import { GameControls } from './GameControls';

const setup = ({ isDebug = false, isPaused = false, skillGauge = 0, isDashReady = true } = {}) => {
  const handlers = {
    onMove: jest.fn(), onTurn: jest.fn(), onAttack: jest.fn(), onDash: jest.fn(), onSkill: jest.fn(),
    onMapToggle: jest.fn(), onHelpToggle: jest.fn(), onPauseToggle: jest.fn(), onDebugToggle: jest.fn(),
  };
  render(
    <GameControls
      {...handlers}
      player={{ ...createPlayer(1, 1), skillGauge }}
      debugState={{ enabled: isDebug, showPanel: false, showFullMap: false, showCoordinates: false, showPath: false }}
      isPaused={isPaused} isDying={false} isAttackReady isDashReady={isDashReady}
      clock={{ now: () => 1000 }}
      movementStateRef={{ current: INITIAL_MOVEMENT_STATE }}
      containerRef={{ current: null }}
    />
  );
  return handlers;
};

describe('回避の操作', () => {
  it.each(['Shift', 'q'])('%s キーで回避する。押しっぱなしでは繰り返さない', key => {
    const { onDash } = setup();
    fireEvent.keyDown(window, { key });
    fireEvent.keyDown(window, { key, repeat: true });
    expect(onDash).toHaveBeenCalledTimes(1);
  });

  it('移動キーを押していれば、その方向を渡す', () => {
    const { onDash } = setup();
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    fireEvent.keyDown(window, { key: 'Shift' });
    expect(onDash).toHaveBeenCalledWith('left');
  });

  it('デバッグ中は、Shift との組み合わせをデバッグ用に残し、Shift だけを離したときに回避する', () => {
    const { onDash, onDebugToggle } = setup({ isDebug: true });
    fireEvent.keyDown(window, { key: 'Shift', shiftKey: true });
    fireEvent.keyDown(window, { key: 'F', shiftKey: true });
    fireEvent.keyUp(window, { key: 'Shift' });
    expect(onDebugToggle).toHaveBeenCalledWith('showFullMap');
    expect(onDash).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: 'Shift', shiftKey: true });
    fireEvent.keyUp(window, { key: 'Shift' });
    expect(onDash).toHaveBeenCalledTimes(1);
  });

  it('止まっている間は受け付けない', () => {
    const { onDash, onSkill } = setup({ isPaused: true });
    fireEvent.keyDown(window, { key: 'Shift' });
    fireEvent.keyDown(window, { key: 'e' });
    expect(onDash).not.toHaveBeenCalled();
    expect(onSkill).not.toHaveBeenCalled();
  });
});

describe('技とタッチのボタン', () => {
  it('E キーで技を出す', () => {
    const { onSkill } = setup();
    fireEvent.keyDown(window, { key: 'e' });
    expect(onSkill).toHaveBeenCalledTimes(1);
  });

  it('触れた瞬間に出る', () => {
    const { onDash, onSkill } = setup({ skillGauge: GAME_BALANCE.skill.maxGauge });
    fireEvent.pointerDown(screen.getByRole('button', { name: '回避' }));
    fireEvent.pointerDown(screen.getByRole('button', { name: '技' }));
    expect(onDash).toHaveBeenCalledTimes(1);
    expect(onSkill).toHaveBeenCalledTimes(1);
  });

  it('気力が足りない技と、再使用を待つ回避は、押せない見た目になる', () => {
    setup({ skillGauge: 10, isDashReady: false });
    expect(screen.getByRole('button', { name: '技' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: '回避' })).toHaveAttribute('aria-disabled', 'true');
  });
});
