/**
 * 続けて何枚も遊ぶときの通しのテスト
 *
 * 前の回の表示の状態（ヒント・結果・動画）が次の回に残らないことを、部品を差し替えずに確かめる。
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'jotai';
import PuzzlePage from './PuzzlePage';

jest.mock('../infrastructure/image/get-image-size', () => ({
  getImageSize: jest.fn().mockResolvedValue({ width: 600, height: 600 }),
}));

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const startWith = async (title: string) => {
  fireEvent.click(screen.getByAltText(title));
  await waitFor(() => expect(screen.getByRole('button', { name: 'パズルを開始' })).toBeEnabled());
  click('パズルを開始');
};
/** 完成させ、絵の演出を飛ばして結果を出す */
const complete = () => {
  click('テスト：パズルを完成させる');
  click('結果を見る');
};
/** 海と空の開館まで、あと1回の状態にする */
const RECORD_BEFORE_OPENING = {
  imageId: 'snowy_mountain_ukiyoe',
  division: 4,
  bestScore: 5000,
  bestRank: '★★★',
  bestTime: 60,
  bestMoves: 90,
  clearCount: 4,
  lastClearDate: '2026-12-01T00:00:00.000Z',
};

beforeEach(() => {
  localStorage.clear();
  render(
    <Provider>
      <PuzzlePage />
    </Provider>
  );
  ['j', 'i', 'n'].forEach(key => fireEvent.keyDown(window, { key }));
  click('入館する');
});

describe('続けて遊ぶ', () => {
  it('設定に戻って別のパズルを完成させても、結果が出る', async () => {
    await startWith('雪山の浮世絵風イラスト');
    complete();
    click('設定に戻る');
    await startWith('月明かりのダンサー');
    complete();
    expect(screen.getByTestId('result-screen')).toBeInTheDocument();
  });

  it('ヒントを出したまま終えても、次のパズルはヒントを隠した状態から始まる', async () => {
    await startWith('雪山の浮世絵風イラスト');
    click('ヒントを表示');
    click('ゲームを終了して設定に戻る');
    await startWith('月明かりのダンサー');
    expect(screen.getByRole('button', { name: 'ヒントを表示' })).toBeInTheDocument();
  });

  it('結果とクリア履歴に、ファイル名ではなく作品名が出る', async () => {
    await startWith('雪山の浮世絵風イラスト');
    complete();
    expect(
      within(screen.getByTestId('result-screen')).getByText('雪山の浮世絵風イラスト')
    ).toBeInTheDocument();
    click('設定に戻る');

    expect(screen.getByText('雪山の浮世絵風イラスト')).toBeInTheDocument();
    click('クリア履歴');
    expect(screen.getByText('雪山の浮世絵風イラスト')).toBeInTheDocument();
    expect(screen.queryByText('snowy_mountain_ukiyoe')).not.toBeInTheDocument();
  });

  it('完成の直後は、結果を出さずに絵だけを見せる', async () => {
    await startWith('雪山の浮世絵風イラスト');
    click('テスト：パズルを完成させる');
    expect(screen.getByText('パズルが完成しました！')).toBeInTheDocument();
    expect(screen.queryByTestId('result-screen')).not.toBeInTheDocument();
  });

  it('結果から1回押すと動画が消音で始まり、やり直すと盤面に残らない', async () => {
    await startWith('雪山の浮世絵風イラスト');
    complete();
    click('この絵を動かす');
    expect(screen.getByTitle<HTMLVideoElement>('動く絵').muted).toBe(true);

    click('もう一度');
    expect(screen.queryByTitle('動く絵')).not.toBeInTheDocument();
    complete();
    expect(screen.queryByTitle('動く絵')).not.toBeInTheDocument();
  });

  it('結果から1回押すと、次の未収蔵の作品が始まる', async () => {
    await startWith('雪山の浮世絵風イラスト');
    complete();
    expect(screen.getByTestId('next-goal')).toHaveTextContent('あと1点');

    click('次の1枚「月明かりのダンサー」');
    await screen.findByRole('button', { name: 'ヒントを表示' });
    complete();
    expect(
      within(screen.getByTestId('result-screen')).getByText('月明かりのダンサー')
    ).toBeInTheDocument();
  });

  it('展示室が開いた回の結果にだけ、開館の知らせが出る', async () => {
    localStorage.setItem('puzzle_records', JSON.stringify([RECORD_BEFORE_OPENING]));
    await startWith('雪山の浮世絵風イラスト');
    complete();
    expect(screen.getByTestId('next-goal')).toHaveTextContent('「海と空」「四季」が開館しました');

    click('もう一度');
    complete();
    expect(screen.getByTestId('next-goal')).not.toHaveTextContent('開館しました');
  });
});
