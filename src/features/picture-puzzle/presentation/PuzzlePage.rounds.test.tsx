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
const complete = () => click('テスト：パズルを完成させる');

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
  it('前の回で結果を隠しても、次のパズルの完成では結果が出る', async () => {
    await startWith('雪山の浮世絵風イラスト');
    complete();
    fireEvent.click(screen.getByTitle('オーバーレイを非表示'));
    fireEvent.click(screen.getAllByRole('button', { name: '設定に戻る' })[0]);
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
    fireEvent.click(screen.getAllByRole('button', { name: '設定に戻る' })[0]);

    expect(screen.getByText('雪山の浮世絵風イラスト')).toBeInTheDocument();
    click('クリア履歴');
    expect(screen.getByText('雪山の浮世絵風イラスト')).toBeInTheDocument();
    expect(screen.queryByText('snowy_mountain_ukiyoe')).not.toBeInTheDocument();
  });
});
