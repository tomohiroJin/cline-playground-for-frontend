/**
 * 一時停止と、初回だけ出るチュートリアルのテスト
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createSeededRandom } from '../../../tests/seeded-random';
import { getElapsedTime } from '../application/services/timer-service';
import type { Position } from '../domain/types/world';
import { ItemType } from '../domain/types/items';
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
// 開始位置にレベルアップの品を置き、すぐに強化を選べるようにする
jest.mock('../domain/entities/item', () => {
  const actual = jest.requireActual('../domain/entities/item');
  return {
    ...actual,
    spawnItems: (_rooms: unknown, _enemies: unknown, [start]: Position[], ids: unknown) => [
      actual.createItem(ItemType.LEVEL_UP, start.x, start.y, ids),
    ],
  };
});

const game = (): GameScreenProps => {
  if (!mockGame) throw new Error('ゲーム画面が出ていない');
  return mockGame;
};
const advance = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

const startGame = () => {
  click('ゲームを開始');
  fireEvent.click(screen.getByText('戦士'));
  click('この職業で開始');
  click('スキップ');
};

/** 止まっているべきもの */
const snapshot = () => ({
  enemies: game().enemies.map(({ id, x, y, hp }) => ({ id, x, y, hp })),
  player: game().player,
  elapsed: getElapsedTime(game().timer, game().clock.now()),
});

/** 開いてから閉じるまで何も変わらず、閉じると続きから動くこと */
const expectFrozenWhileOpen = (open: () => void, close: () => void) => {
  advance(2000);
  act(open);
  const before = snapshot();
  const { x, y } = game().player;
  advance(60_000);
  act(() => {
    game().onMove('up');
    game().onMove('down');
    game().onAttack();
  });
  expect(snapshot()).toEqual(before);
  expect(game().player).toMatchObject({ x, y });
  act(close);
  advance(3000);
  const after = snapshot();
  expect(after.elapsed).toBe(before.elapsed + 3000);
  expect(after.enemies).not.toEqual(before.enemies);
};

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-26T00:00:00Z') });
  jest.spyOn(Math, 'random').mockImplementation(createSeededRandom(1));
  localStorage.clear();
  mockGame = undefined;
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('初回のチュートリアル', () => {
  it('初回だけ出て、鍵の入手方法・敵の構えの避け方・地図の読み方を伝える', () => {
    const { unmount } = render(<IpnePage />);
    startGame();
    click('次へ');
    expect(screen.getByText(/鍵がないと開きません/)).toBeInTheDocument();
    expect(screen.getByText(/ボスを倒します/)).toBeInTheDocument();
    click('次へ');
    expect(screen.getByText(/赤いマスから出れば空振り/)).toBeInTheDocument();
    expect(screen.getByText(/赤いマスが濃くなった瞬間に回避し/)).toBeInTheDocument();
    click('次へ');
    expect(screen.getByText(/攻撃が当たる直前に回避すると「見切り」/)).toBeInTheDocument();
    click('次へ');
    expect(screen.getByText(/調べ始めると警報が鳴り/)).toBeInTheDocument();
    click('次へ');
    expect(screen.getByText(/おおよその方角/)).toBeInTheDocument();
    click('次へ');
    click('はじめる');
    expect(screen.queryByRole('dialog', { name: 'チュートリアル' })).not.toBeInTheDocument();

    unmount();
    render(<IpnePage />);
    startGame();
    expect(screen.queryByRole('dialog', { name: 'チュートリアル' })).not.toBeInTheDocument();
  });

  it('スキップでき、スキップしても次からは出ない', () => {
    const { unmount } = render(<IpnePage />);
    startGame();
    click('スキップ');
    expect(screen.queryByRole('dialog', { name: 'チュートリアル' })).not.toBeInTheDocument();
    unmount();
    render(<IpnePage />);
    startGame();
    expect(screen.queryByRole('dialog', { name: 'チュートリアル' })).not.toBeInTheDocument();
  });

  it('読んでいる間は時間が進まない', () => {
    render(<IpnePage />);
    startGame();
    expectFrozenWhileOpen(() => undefined, () => click('スキップ'));
  });
});

describe('一時停止', () => {
  beforeEach(() => {
    localStorage.setItem('ipne_tutorial_completed', 'true');
    render(<IpnePage />);
    startGame();
  });

  it('ヘルプを開いている間は、敵・HP・経過時間が変わらない', () => {
    expectFrozenWhileOpen(() => game().onHelpToggle(), () => game().onHelpToggle());
  });

  it('強化を選んでいる間は、敵・HP・経過時間が変わらない', () => {
    expectFrozenWhileOpen(() => game().onOpenLevelUpModal(), () => click('後で選ぶ'));
  });

  it('一時停止の間は、敵・HP・経過時間が変わらない', () => {
    expectFrozenWhileOpen(() => game().onPauseToggle(), () => click('再開する'));
  });

  it('一時停止からヘルプを開いて閉じても、止まったままでいる', () => {
    act(() => game().onPauseToggle());
    click('ヘルプを見る');
    expect(game().showHelp).toBe(true);
    act(() => game().onPauseToggle());
    expect(game().showHelp).toBe(false);
    expect(screen.getByRole('dialog', { name: '一時停止中' })).toBeInTheDocument();
    expect(game().isPaused).toBe(true);
  });

  it('強化を選んでいる間はヘルプを重ねない', () => {
    advance(400);
    act(() => game().onOpenLevelUpModal());
    act(() => game().onHelpToggle());
    expect(game().showHelp).toBe(false);
  });
});
