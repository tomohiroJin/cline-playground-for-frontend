import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LabyrinthOfShadowsGame from './LabyrinthOfShadowsGame';
import type { LabyrinthSceneProps } from './three/LabyrinthScene';
import { saveScore } from '../../../shared/storage/score-storage';
import { audioService } from '../infrastructure/audio-service';

// 3D シーンは jsdom で描けないため、受け取った props だけを記録する
let sceneProps: LabyrinthSceneProps | undefined;
jest.mock('./three/LabyrinthScene', () => ({
  LabyrinthScene: (props: LabyrinthSceneProps) => {
    sceneProps = props;
    return <div data-testid="scene" />;
  },
}));
jest.mock('../../../shared/storage/score-storage', () => ({
  saveScore: jest.fn(() => Promise.resolve()),
  getHighScore: jest.fn(() => Promise.resolve(0)),
}));
jest.mock('../infrastructure/audio-service', () => ({
  audioService: { play: jest.fn(), playSpatial: jest.fn(), startBGM: jest.fn(), stopBGM: jest.fn() },
}));

/** タイトルから物語を飛ばしてプレイ画面まで進める */
const startPlaying = async () => {
  render(<LabyrinthOfShadowsGame />);
  fireEvent.click(screen.getByText('初級'));
  fireEvent.click(screen.getByText('スキップ'));
  await waitFor(() => expect(screen.getByTestId('scene')).toBeInTheDocument());
};

describe('LabyrinthOfShadowsGame', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    sceneProps = undefined;
  });

  test('ポーズ中の「タイトルへ」は、物語を挟まずスコアも保存せずにタイトルへ戻る', async () => {
    await startPlaying();
    fireEvent.keyDown(window, { key: 'Escape' });
    jest.mocked(audioService.stopBGM).mockClear();

    fireEvent.click(screen.getByText(/タイトルへ/));

    expect(screen.getByText('LABYRINTH')).toBeInTheDocument();
    expect(saveScore).not.toHaveBeenCalled();
    expect(audioService.stopBGM).toHaveBeenCalled();
  });

  test('敵に捕まったときは、これまでどおり物語を出してスコアを保存する', async () => {
    await startPlaying();
    React.act(() => sceneProps!.onGameEnd('gameover'));

    expect(screen.queryByText('LABYRINTH')).not.toBeInTheDocument();
    expect(saveScore).toHaveBeenCalledTimes(1);
  });

  test('タッチの小石ボタンを押すと、次のフレームで投げる合図が立つ', async () => {
    await startPlaying();
    expect(sceneProps!.throwRef.current).toBe(false);

    fireEvent.pointerDown(screen.getByRole('button', { name: /小石/ }));

    expect(sceneProps!.throwRef.current).toBe(true);
  });

  test('ポーズボタンで止まり、「再開」で続きから遊べる', async () => {
    await startPlaying();

    fireEvent.click(screen.getByRole('button', { name: 'ポーズ' }));
    expect(sceneProps!.paused).toBe(true);

    fireEvent.click(screen.getByText(/▶️ 再開/));
    expect(sceneProps!.paused).toBe(false);
  });

  test('終わった直後に「もう1回」を押すと、1回の操作で同じ難易度が始まる', async () => {
    await startPlaying();
    const first = sceneProps!.gameRef.current;
    React.act(() => sceneProps!.onGameEnd('gameover'));

    fireEvent.click(screen.getByRole('button', { name: /もう1回（初級）/ }));

    expect(screen.getByTestId('scene')).toBeInTheDocument();
    expect(sceneProps!.gameRef.current).not.toBe(first);
    expect(sceneProps!.diff).toBe('EASY');
  });

  test('2回目からは、タイトルから始めても導入の物語を挟まない', async () => {
    await startPlaying();
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(screen.getByText(/タイトルへ/));

    fireEvent.click(screen.getByText('中級'));

    expect(screen.getByTestId('scene')).toBeInTheDocument();
    expect(sceneProps!.diff).toBe('NORMAL');
  });

  test('キーを使う間はタッチのボタンを隠して迷宮を広げ、画面に触れたら戻す', async () => {
    await startPlaying();
    fireEvent.keyDown(window, { key: 'w' });
    expect(screen.queryByTestId('controls')).not.toBeInTheDocument();
    expect(sceneProps!.fullScreen).toBe(true);

    React.act(() => { window.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType: 'touch' })); });
    expect(screen.getByTestId('controls')).toBeInTheDocument();
    expect(sceneProps!.fullScreen).toBe(false);
  });
});
