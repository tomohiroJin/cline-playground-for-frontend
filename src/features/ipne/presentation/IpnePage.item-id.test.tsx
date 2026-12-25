/**
 * 敵が落とした品と、配置済みの品の ID が重ならないことのテスト
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { IdGenerator } from '../domain/ports/id-generator';
import type { Position, Room } from '../domain/types/world';
import { Direction } from '../domain/types/world';
import IpnePage from './IpnePage';
import type { GameScreen } from './screens/Game';

type GameScreenProps = React.ComponentProps<typeof GameScreen>;

let mockGame: GameScreenProps | undefined;

jest.mock('./screens/Game', () => ({
  GameScreen: (props: GameScreenProps) => {
    mockGame = props;
    return null;
  },
}));
jest.mock('./hooks/use-game-audio', () => ({
  useGameAudio: () => ({ isAudioReady: true, showAudioSettings: false, audioSettings: { isMuted: true } }),
}));
// 開始位置の隣に、一撃で倒せるボスだけを置く
jest.mock('../application/use-cases/enemy-spawner', () => ({
  spawnEnemiesForStage: (rooms: Room[], start: Position, _goal: Position, _stage: unknown, ids: IdGenerator) => {
    const { createBoss } = jest.requireActual('../domain/entities/enemy');
    const next = rooms.flatMap(room => room.tiles ?? [])
      .find(({ x, y }) => Math.abs(x - start.x) + Math.abs(y - start.y) === 1);
    return next ? [{ ...createBoss(next.x, next.y, ids), hp: 1 }] : [];
  },
}));

const game = (): GameScreenProps => {
  if (!mockGame) throw new Error('ゲーム画面が出ていない');
  return mockGame;
};

it('落とした品を拾っても、マップ上の鍵は消えない', () => {
  localStorage.setItem('ipne_tutorial_completed', 'true');
  render(<IpnePage />);
  fireEvent.click(screen.getByRole('button', { name: 'ゲームを開始' }));
  fireEvent.click(screen.getByAltText('戦士'));
  fireEvent.click(screen.getByRole('button', { name: 'この職業で開始' }));
  fireEvent.click(screen.getByRole('button', { name: 'スキップ' }));

  const { player, enemies: [boss], items: placed } = game();
  const direction = boss.x > player.x ? Direction.RIGHT : boss.x < player.x ? Direction.LEFT
    : boss.y > player.y ? Direction.DOWN : Direction.UP;
  act(() => game().onTurn(direction));
  act(() => game().onAttack());

  const { items } = game();
  expect(items).toHaveLength(placed.length + 1);
  expect(new Set(items.map(({ id }) => id)).size).toBe(items.length);
});
