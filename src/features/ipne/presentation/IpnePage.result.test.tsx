/**
 * 倒れたときの結果表示と、職業ごとの記録のテスト
 */
import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { Player } from '../domain/types/player';
import IpnePage from './IpnePage';

let mockIsFatal = false;

jest.mock('./screens/Game', () => ({ GameScreen: () => null }));
jest.mock('./hooks/use-game-audio', () => ({
  useGameAudio: () => ({ isAudioReady: true, showAudioSettings: false, audioSettings: { isMuted: true } }),
}));
// 敵の動きに左右されないよう敵を置かず、合図をしたら3体倒した状態で力尽きたことにする
jest.mock('../application/use-cases/enemy-spawner', () => ({ spawnEnemiesForStage: () => [] }));
jest.mock('../application/use-cases/resolve-regen', () => ({
  resolveRegen: (player: Player) => (mockIsFatal ? { ...player, hp: 0, killCount: 3, level: 2 } : player),
}));

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const advance = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
const cardOf = (alt: string) => within(screen.getByAltText(alt).closest('button') as HTMLElement);

beforeEach(() => {
  jest.useFakeTimers();
  mockIsFatal = false;
  localStorage.clear();
  localStorage.setItem('ipne_tutorial_completed', 'true');
});

afterEach(() => jest.useRealTimers());

it('倒れると今回の結果を出し、再読込しても最深到達を職業選択に出す', () => {
  const { unmount } = render(<IpnePage />);
  click('ゲームを開始');
  expect(cardOf('戦士').getByText('記録なし')).toBeInTheDocument();
  fireEvent.click(screen.getByAltText('戦士'));
  click('この職業で開始');
  click('スキップ');
  advance(64_800);
  mockIsFatal = true;
  advance(200);
  // 倒れる演出とゲームオーバー画面の間は、時間を数えない
  advance(10_000);

  const result = within(screen.getByRole('region', { name: '今回の結果' }));
  expect(result.getByText('STAGE 1')).toBeInTheDocument();
  expect(result.getByText('01:05')).toBeInTheDocument();
  expect(result.getByText('3体')).toBeInTheDocument();
  expect(result.getByText('Lv.2')).toBeInTheDocument();

  unmount();
  render(<IpnePage />);
  click('ゲームを開始');
  expect(cardOf('戦士').getByText('最深到達: STAGE 1')).toBeInTheDocument();
  expect(cardOf('盗賊').getByText('記録なし')).toBeInTheDocument();
});
