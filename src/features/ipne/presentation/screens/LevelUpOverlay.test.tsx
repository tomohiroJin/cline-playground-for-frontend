import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { createPlayer } from '../../domain/entities/player';
import { PerkType, StatType } from '../../domain/types/player';
import { LevelUpOverlayComponent } from './GameModals';

it('提示された候補だけを出し、選んだ強化を伝える', () => {
  const onChoose = jest.fn();
  render(
    <LevelUpOverlayComponent
      player={{ ...createPlayer(1, 1), perks: [PerkType.KILL_HEAL] }}
      pendingPoints={1}
      offer={[StatType.ATTACK_POWER, PerkType.HEAVY_BLOW, PerkType.TRAP_WARD]}
      onChoose={onChoose}
      onClose={jest.fn()}
    />
  );
  expect(screen.getAllByRole('button')).toHaveLength(4); // 候補3つと「後で選ぶ」
  expect(screen.getByText('習得済みの特性: 戦利の活力')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /剛撃.*戦士専用.*2マス弾き飛ばす/ }));
  expect(onChoose).toHaveBeenCalledWith(PerkType.HEAVY_BLOW);
});
