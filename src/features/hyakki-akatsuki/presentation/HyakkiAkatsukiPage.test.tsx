import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import HyakkiAkatsukiPage from './HyakkiAkatsukiPage';

const cellAt = (x: number, y: number): HTMLElement => {
  const cell = document.querySelector<HTMLElement>(`[data-x="${x}"][data-y="${y}"]`);
  if (!cell) throw new Error(`マス (${x},${y}) が見つからない`);
  return cell;
};

const positionOf = (selector: string): string | undefined => {
  const cell = document.querySelector(selector)?.closest<HTMLElement>('[data-x]');
  return cell ? `${cell.dataset.x},${cell.dataset.y}` : undefined;
};

const playerPosition = (): string | undefined => positionOf('[data-piece="player"]');
const oniPosition = (): string | undefined => positionOf('[data-piece="yokai"][data-yokai="oni"]');

const nextDangerKeys = (): ReadonlyArray<string> =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-danger="next"]'))
    .map((cell) => `${cell.dataset.x},${cell.dataset.y}`)
    .sort();

const pressKey = (key: string): boolean => fireEvent.keyDown(window, { key });
const pressKeys = (keys: ReadonlyArray<string>): void => keys.forEach(pressKey);
const waitOnce = (): boolean => fireEvent.click(screen.getByRole('button', { name: 'どっこいしょ' }));

describe('HyakkiAkatsukiPage（亥の刻・行列1体）', () => {
  describe('最初の表示', () => {
    it('題名を見出しとして表示する', () => {
      render(<HyakkiAkatsukiPage />);

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('百鬼うつし・暁 ― 辻をやり過ごす');
    });

    it('7×7 の49マスを、座標つきで並べる', () => {
      render(<HyakkiAkatsukiPage />);

      expect(document.querySelectorAll('[data-x][data-y]')).toHaveLength(49);
      expect(cellAt(6, 6)).toBeInTheDocument();
    });

    it('プレイヤーは盤面の中央に、鬼の札は右端にいる', () => {
      render(<HyakkiAkatsukiPage />);

      expect(playerPosition()).toBe('3,3');
      expect(oniPosition()).toBe('6,2');
      expect(cellAt(6, 2)).toHaveTextContent('鬼');
    });

    it('次の手で危険になるマス（鬼の次の位置と周囲8マス）を示す', () => {
      render(<HyakkiAkatsukiPage />);

      expect(nextDangerKeys()).toEqual(['4,1', '4,2', '4,3', '5,1', '5,2', '5,3', '6,1', '6,2', '6,3']);
    });

    it('危険になるマスには、色だけでなく「×」の記号を重ねる', () => {
      render(<HyakkiAkatsukiPage />);

      expect(cellAt(5, 2)).toHaveTextContent('×');
      expect(cellAt(0, 6)).not.toHaveTextContent('×');
    });

    it('残りの手数を表示する', () => {
      render(<HyakkiAkatsukiPage />);

      expect(screen.getByRole('status')).toHaveTextContent('残り 12 手');
    });
  });

  describe('操作', () => {
    it.each([
      ['ArrowUp', '3,2'],
      ['ArrowDown', '3,4'],
      ['ArrowLeft', '2,3'],
      ['ArrowRight', '4,3'],
      ['w', '3,2'],
      ['s', '3,4'],
      ['a', '2,3'],
      ['d', '4,3'],
      ['W', '3,2'],
    ])('%s キーで1マス動く', (key, expected) => {
      render(<HyakkiAkatsukiPage />);

      pressKey(key);

      expect(playerPosition()).toBe(expected);
    });

    it('1手ごとに、鬼が道筋を1マス進み、危険になるマスの表示も進む', () => {
      render(<HyakkiAkatsukiPage />);

      pressKey('ArrowDown');

      expect(oniPosition()).toBe('5,2');
      expect(nextDangerKeys()).toEqual(['3,1', '3,2', '3,3', '4,1', '4,2', '4,3', '5,1', '5,2', '5,3']);
      expect(screen.getByRole('status')).toHaveTextContent('残り 11 手');
    });

    it('上下左右の隣のマスをタップすると、そこへ動く', () => {
      render(<HyakkiAkatsukiPage />);

      fireEvent.click(cellAt(3, 4));

      expect(playerPosition()).toBe('3,4');
    });

    it('隣でないマスをタップしても、動かず、手数も進まない', () => {
      render(<HyakkiAkatsukiPage />);

      fireEvent.click(cellAt(0, 6));
      fireEvent.click(cellAt(4, 4));

      expect(playerPosition()).toBe('3,3');
      expect(screen.getByRole('status')).toHaveTextContent('残り 12 手');
    });

    it('「どっこいしょ」で、動かずに1手を使う', () => {
      render(<HyakkiAkatsukiPage />);

      waitOnce();

      expect(playerPosition()).toBe('3,3');
      expect(oniPosition()).toBe('5,2');
    });

    it('塀へは動けず、手数も進まない', () => {
      render(<HyakkiAkatsukiPage />);
      // 鬼の後ろへ回り込んで、塀のすぐ下 (5,1) まで行く
      pressKeys(['ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp']);
      expect(playerPosition()).toBe('5,1');

      pressKey('ArrowUp');

      expect(playerPosition()).toBe('5,1');
      expect(screen.getByRole('status')).toHaveTextContent('残り 6 手');
    });

    it('修飾キーを押しながらのキーでは動かない', () => {
      render(<HyakkiAkatsukiPage />);

      fireEvent.keyDown(window, { key: 's', ctrlKey: true });

      expect(playerPosition()).toBe('3,3');
    });
  });

  describe('終わり方', () => {
    it('12手のあいだ見つからなければ、生き延びたことを表示する', () => {
      render(<HyakkiAkatsukiPage />);

      pressKeys(['ArrowDown', 'ArrowDown', 'ArrowDown']);
      Array.from({ length: 9 }).forEach(waitOnce);

      expect(screen.getByRole('status')).toHaveTextContent('12手、生き延びた。');
      expect(document.querySelector('[data-status="survived"]')).toBeInTheDocument();
    });

    it('危険マスに入ると、見つかったことを表示する', () => {
      render(<HyakkiAkatsukiPage />);

      waitOnce();
      waitOnce();

      expect(screen.getByRole('status')).toHaveTextContent('見つかった。');
      expect(document.querySelector('[data-status="caught"]')).toBeInTheDocument();
    });

    it('終わったあとは、操作を受け付けない', () => {
      render(<HyakkiAkatsukiPage />);
      waitOnce();
      waitOnce();

      pressKey('ArrowDown');

      expect(playerPosition()).toBe('3,3');
      expect(screen.getByRole('button', { name: 'どっこいしょ' })).toBeDisabled();
    });
  });
});
