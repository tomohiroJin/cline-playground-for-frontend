/**
 * 「本日の一枚」と鑑定チャレンジの通しのテスト
 *
 * 部品は差し替えず、実際の保存（localStorage）を通して、画面を作り直しても記録が見えることを確かめる。
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'jotai';
import PuzzlePage from './PuzzlePage';

jest.mock('../infrastructure/image/get-image-size', () => ({
  getImageSize: jest.fn().mockResolvedValue({ width: 600, height: 600 }),
}));

/** 新しい Provider で開き直す（再読み込みの代わり） */
const open = () =>
  render(
    <Provider>
      <PuzzlePage />
    </Provider>
  );
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
/** 作品を選び、大きさが読めて開始できるようになってから始める */
const selectImageAndStart = async () => {
  fireEvent.click(screen.getByAltText('雪山の浮世絵風イラスト'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'パズルを開始' })).toBeEnabled());
  click('パズルを開始');
};
const enableDebug = () => ['j', 'i', 'n'].forEach(key => fireEvent.keyDown(window, { key }));

beforeEach(() => {
  localStorage.clear();
});

describe('本日の一枚', () => {
  it('解くと、開き直しても挑戦済みであることと成績が見える', async () => {
    const { unmount } = open();
    expect(screen.getByTestId('daily-status')).not.toHaveTextContent('挑戦済み');

    enableDebug();
    click('本日の一枚');
    expect(await screen.findByTestId('daily-banner')).toHaveTextContent('同じ配置から始まります');
    click('テスト：パズルを完成させる');
    click('結果を見る');
    expect(screen.getByText('本日の一枚を達成。連続 1日')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'タイトルに戻る' })[0]);
    expect(screen.getByTestId('daily-status')).toHaveTextContent('挑戦済み ★★★');

    unmount();
    open();
    expect(screen.getByTestId('daily-status')).toHaveTextContent('挑戦済み ★★★');
    expect(screen.getByTestId('daily-status')).toHaveTextContent('連続 1日');
  });

  it('終えて通常の設定に入ると、日替わりの作品は選ばれていない', async () => {
    open();
    click('本日の一枚');
    await screen.findByTestId('daily-banner');
    click('ゲームを終了してタイトルに戻る');
    click('入館する');
    expect(screen.getByRole('button', { name: 'パズルを開始' })).toBeDisabled();
  });
});

describe('鑑定チャレンジ', () => {
  const startChallenge = async () => {
    enableDebug();
    click('鑑定チャレンジ');
    // 始める前から条件が見える
    expect(screen.getByTestId('challenge-banner')).toHaveTextContent('手数 100手以内');
    await selectImageAndStart();
  };

  it('プレイ中に条件と残りが見え、獲得したメダルが収蔵目録に残る', async () => {
    const { unmount } = open();
    await startChallenge();
    expect(screen.getByTestId('challenge-banner')).toHaveTextContent('残り 100手');
    click('テスト：パズルを完成させる');
    click('結果を見る');
    expect(within(screen.getByTestId('result-screen')).getByText('金')).toBeInTheDocument();

    unmount();
    open();
    click('収蔵目録を見る');
    expect(screen.getByText('鑑定メダル 金 4×4')).toBeInTheDocument();
  });

  it('通常の遊び方では、条件を出さず、メダルも残さない', async () => {
    open();
    enableDebug();
    click('入館する');
    expect(screen.queryByTestId('challenge-banner')).not.toBeInTheDocument();
    await selectImageAndStart();
    click('テスト：パズルを完成させる');
    expect(localStorage.getItem('puzzle_medals')).toBeNull();
  });
});
