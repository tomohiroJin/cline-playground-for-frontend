import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { AkatsukiGame } from './AkatsukiGame';
import { PLAY_LOG_KEY, playLogStorage } from '../../infrastructure/play-log-storage';
import { FIXED_BOAR_HOUR } from '../../test-helpers';

// 固定の盤面（最善は 410 点）で遊ぶ
const renderGame = (props: Partial<React.ComponentProps<typeof AkatsukiGame>> = {}): void => {
  render(<AkatsukiGame board={FIXED_BOAR_HOUR} bestScore={410} seed={1} repository={playLogStorage} showDevLog={false} {...props} />);
};

const cellAt = (x: number, y: number): HTMLElement => {
  const cell = document.querySelector<HTMLElement>(`[data-x="${x}"][data-y="${y}"]`);
  if (!cell) throw new Error(`マス (${x},${y}) が見つからない`);
  return cell;
};

const pieceOf = (yokai: string): HTMLElement => {
  const piece = document.querySelector<HTMLElement>(`[data-piece="yokai"][data-yokai="${yokai}"]`);
  if (!piece) throw new Error(`${yokai} の札が見つからない`);
  return piece;
};

const positionOf = (selector: string): string | undefined => {
  const cell = document.querySelector(selector)?.closest<HTMLElement>('[data-x]');
  return cell ? `${cell.dataset.x},${cell.dataset.y}` : undefined;
};

const playerPosition = (): string | undefined => positionOf('[data-piece="player"]');
const yokaiPosition = (yokai: string): string | undefined => positionOf(`[data-piece="yokai"][data-yokai="${yokai}"]`);

const keysOf = (selector: string): ReadonlyArray<string> =>
  Array.from(document.querySelectorAll<HTMLElement>(selector))
    .map((cell) => `${cell.dataset.x},${cell.dataset.y}`)
    .sort();

const nextDangerKeys = (): ReadonlyArray<string> => keysOf('[data-danger="next"]');
const rangeKeys = (yokai: string): ReadonlyArray<string> => keysOf(`[data-range="${yokai}"]`);

const SYMBOL_KEYS: Readonly<Record<string, string>> = { '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight' };

const pressKey = (key: string): boolean => fireEvent.keyDown(window, { key });
const waitOnce = (): boolean => fireEvent.click(screen.getByRole('button', { name: 'どっこいしょ' }));
/** 「↓→・↑」のような入力列を打つ（・は待機） */
const playSequence = (sequence: string): void =>
  [...sequence].forEach((symbol) => (symbol === '・' ? waitOnce() : pressKey(SYMBOL_KEYS[symbol])));

const status = (): HTMLElement => screen.getByRole('status');
const score = (): HTMLElement => screen.getByTestId('score');
const memorizedList = (): HTMLElement => screen.getByRole('list', { name: '見覚えた妖怪' });
const storedLogs = (): ReadonlyArray<{ turns: ReadonlyArray<unknown>; status: string; score: number }> =>
  JSON.parse(localStorage.getItem(PLAY_LOG_KEY) ?? '[]');

describe('AkatsukiGame（亥の刻・行列4体）', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('最初の表示', () => {
    it('7×7 の49マスを、座標つきで並べる', () => {
      renderGame();

      expect(document.querySelectorAll('[data-x][data-y]')).toHaveLength(49);
    });

    it('プレイヤーは盤面の中央に、先頭の鬼の札は右端にいて、ほかの妖怪はまだ盤面にいない', () => {
      renderGame();

      expect(playerPosition()).toBe('3,3');
      expect(yokaiPosition('oni')).toBe('6,2');
      expect(cellAt(6, 2)).toHaveTextContent('鬼');
      expect(document.querySelectorAll('[data-piece="yokai"]')).toHaveLength(1);
    });

    it('次の手で危険になるマス（鬼の次の位置と周囲8マス）を示す', () => {
      renderGame();

      expect(nextDangerKeys()).toEqual(['4,1', '4,2', '4,3', '5,1', '5,2', '5,3', '6,1', '6,2', '6,3']);
    });

    it('危険になるマスには、色だけでなく「×」の記号を重ねる', () => {
      renderGame();

      expect(cellAt(5, 2)).toHaveTextContent('×');
      expect(cellAt(0, 6)).not.toHaveTextContent('×');
    });

    it('残りの手数と、得点 0 と、空の見覚え一覧を表示する', () => {
      renderGame();

      expect(status()).toHaveTextContent('残り 12 手');
      expect(score()).toHaveTextContent('0');
      expect(within(memorizedList()).queryAllByRole('listitem')).toHaveLength(0);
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
      renderGame();

      pressKey(key);

      expect(playerPosition()).toBe(expected);
    });

    it('上下左右の隣のマスをタップすると、そこへ動く', () => {
      renderGame();

      fireEvent.click(cellAt(3, 4));

      expect(playerPosition()).toBe('3,4');
    });

    it('隣でないマスをタップしても、動かず、手数も進まない', () => {
      renderGame();

      fireEvent.click(cellAt(0, 6));
      fireEvent.click(cellAt(4, 4));

      expect(playerPosition()).toBe('3,3');
      expect(status()).toHaveTextContent('残り 12 手');
    });

    it('「どっこいしょ」で、動かずに1手を使う', () => {
      renderGame();

      waitOnce();

      expect(playerPosition()).toBe('3,3');
      expect(yokaiPosition('oni')).toBe('5,2');
    });

    it('盤面の外へは動けず、手数も進まない', () => {
      renderGame();
      playSequence('↓↓↓');
      expect(playerPosition()).toBe('3,6');

      pressKey('ArrowDown');

      expect(playerPosition()).toBe('3,6');
      expect(status()).toHaveTextContent('残り 9 手');
    });

    it('修飾キーを押しながらのキーでは動かない', () => {
      renderGame();

      fireEvent.keyDown(window, { key: 's', ctrlKey: true });

      expect(playerPosition()).toBe('3,3');
    });
  });

  describe('行列', () => {
    it('1手ごとに全員が道筋を1マス進み、後ろの妖怪が2手おきに右端から入る', () => {
      renderGame();

      playSequence('↓↓');
      expect(yokaiPosition('oni')).toBe('4,2');
      expect(yokaiPosition('kasa')).toBe('6,2');
      expect(cellAt(6, 2)).toHaveTextContent('傘');

      playSequence('↓・・・');
      expect(yokaiPosition('me')).toBe('4,2');
      expect(yokaiPosition('kitsune')).toBe('6,2');
      expect(cellAt(4, 2)).toHaveTextContent('目');
      expect(cellAt(6, 2)).toHaveTextContent('狐');
    });

    it('次に入ってくる妖怪のぶんも含めて、次の手で危険になるマスを示す', () => {
      renderGame();

      pressKey('ArrowDown');

      // 2手目: 鬼は (4,2) の周囲、傘は右端 (6,2) に入って前方2マス
      expect(nextDangerKeys()).toEqual(['3,1', '3,2', '3,3', '4,1', '4,2', '4,3', '5,1', '5,2', '5,3', '6,2']);
    });
  });

  describe('見覚えと得点', () => {
    it('妖怪の上下左右の隣で手を終えると、見覚えて 100 点を得て、一覧に札が並ぶ', () => {
      renderGame();

      playSequence('↓→・↑');

      expect(score()).toHaveTextContent('100');
      expect(within(memorizedList()).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['傘']);
      expect(document.querySelector('[data-memorized="kasa"]')).toBeInTheDocument();
    });

    it('見覚えた妖怪には気づかれた印「!」が付き、次の手は上下左右の隣も危険になる', () => {
      renderGame();

      playSequence('↓→・↑');

      expect(pieceOf('kasa')).toHaveAttribute('data-alerted', 'true');
      expect(pieceOf('kasa')).toHaveTextContent('!');
      expect(pieceOf('oni')).not.toHaveAttribute('data-alerted');
      // 次の傘は (3,2)。その真下 (3,3) は、気づかれていなければ安全なマス
      expect(nextDangerKeys()).toContain('3,3');
    });

    it('続けて見覚えると、連続の点が加わる', () => {
      renderGame();

      playSequence('↓→・↑→→');

      expect(score()).toHaveTextContent('350');
      expect(within(memorizedList()).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['傘', '目', '狐']);
    });
  });

  describe('妖怪の危険範囲', () => {
    it('札にマウスを乗せると、その妖怪が次の手で危険にするマスだけを示す', () => {
      renderGame();
      playSequence('↓↓');

      fireEvent.mouseEnter(pieceOf('kasa'));

      // 次の傘は (5,2) にいて、西へ前方2マス
      expect(rangeKeys('kasa')).toEqual(['3,2', '4,2', '5,2']);
    });

    it('マウスを離すと、表示が消える', () => {
      renderGame();
      fireEvent.mouseEnter(pieceOf('oni'));
      expect(rangeKeys('oni')).toHaveLength(9);

      fireEvent.mouseLeave(pieceOf('oni'));

      expect(rangeKeys('oni')).toEqual([]);
    });

    describe('長押し', () => {
      beforeEach(() => {
        jest.useFakeTimers();
      });

      afterEach(() => {
        jest.useRealTimers();
      });

      it('札を長押しすると危険範囲を示し、指を離すと消える', () => {
        renderGame();

        fireEvent.touchStart(pieceOf('oni'));
        act(() => {
          jest.advanceTimersByTime(400);
        });
        expect(rangeKeys('oni')).toHaveLength(9);

        fireEvent.touchEnd(pieceOf('oni'));
        expect(rangeKeys('oni')).toEqual([]);
      });

      it('すぐに指を離したときは、示さない', () => {
        renderGame();

        fireEvent.touchStart(pieceOf('oni'));
        act(() => {
          jest.advanceTimersByTime(200);
        });
        fireEvent.touchEnd(pieceOf('oni'));
        act(() => {
          jest.advanceTimersByTime(400);
        });

        expect(rangeKeys('oni')).toEqual([]);
      });
    });
  });

  describe('終わり方', () => {
    it('12手のあいだ見つからなければ、生き延びたことを表示し、50 点を得る', () => {
      renderGame();

      playSequence('↓↓↓・・・・・・・・・');

      expect(status()).toHaveTextContent('12手、生き延びた。');
      expect(document.querySelector('[data-status="survived"]')).toBeInTheDocument();
      expect(score()).toHaveTextContent('50');
    });

    it('襟の守りを使ったあとで危険マスに入ると、見つかったことを表示する', () => {
      renderGame();

      playSequence('・・・');

      expect(status()).toHaveTextContent('見つかった。');
      expect(document.querySelector('[data-status="caught"]')).toBeInTheDocument();
    });

    it('終わったあとは、操作を受け付けない', () => {
      renderGame();
      playSequence('・・・');

      pressKey('ArrowDown');

      expect(playerPosition()).toBe('3,3');
      expect(screen.getByRole('button', { name: 'どっこいしょ' })).toBeDisabled();
    });
  });

  describe('やり直し', () => {
    it('「もう一度」で、得点も見覚えも手数も最初に戻る', () => {
      renderGame();
      playSequence('↓→・↑←→');
      expect(status()).toHaveTextContent('見つかった。');

      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));

      expect(status()).toHaveTextContent('残り 12 手');
      expect(score()).toHaveTextContent('0');
      expect(within(memorizedList()).queryAllByRole('listitem')).toHaveLength(0);
      expect(playerPosition()).toBe('3,3');
      expect(yokaiPosition('oni')).toBe('6,2');
    });

    it('遊んでいる途中でも、やり直せる', () => {
      renderGame();
      playSequence('↓');

      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));

      expect(status()).toHaveTextContent('残り 12 手');
    });
  });

  describe('判定用のログ', () => {
    it('手番ごとに、安全な手の数と見覚えできる手の数を localStorage に記録する', () => {
      renderGame();

      playSequence('↓→・↑');

      expect(storedLogs()).toHaveLength(1);
      expect(storedLogs()[0]).toMatchObject({ status: 'playing', score: 100 });
      expect(storedLogs()[0].turns).toEqual([
        { step: 1, action: 'down', safeMoves: 4, memorizeMoves: 0, sighted: [] },
        { step: 2, action: 'right', safeMoves: 4, memorizeMoves: 0, sighted: [] },
        { step: 3, action: 'wait', safeMoves: 4, memorizeMoves: 0, sighted: [] },
        { step: 4, action: 'up', safeMoves: 5, memorizeMoves: 1, sighted: ['kasa'] },
      ]);
    });

    it('やり直すと、別の回として記録する', () => {
      renderGame();
      playSequence('・・・');

      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));
      playSequence('↓');

      expect(storedLogs().map((log) => [log.status, log.turns.length])).toEqual([
        ['caught', 3],
        ['playing', 1],
      ]);
    });

    it('どの盤面で遊んだか（シード）も記録する', () => {
      renderGame({ seed: 20261225 });

      playSequence('↓');

      expect(storedLogs()[0]).toMatchObject({ seed: 20261225 });
    });

    it('ふだんは、ログの集計を表示しない', () => {
      renderGame();

      expect(screen.queryByRole('region', { name: '判定用のログ' })).not.toBeInTheDocument();
    });

    it('開発用の表示では、分かれていた手番の割合を表示する', () => {
      renderGame({ showDevLog: true });

      playSequence('↓→・↑');

      const panel = screen.getByRole('region', { name: '判定用のログ' });
      expect(panel).toHaveTextContent('1回・4手番');
      expect(panel).toHaveTextContent('分かれていた手番 1（25%）');
      expect(panel).toHaveTextContent('いまの手番: 安全な手 3、見覚えできる手 1');
    });
  });

  describe('御札', () => {
    const collar = (): HTMLElement => screen.getByTestId('collar');
    const songButton = (): HTMLElement => screen.getByRole('button', { name: /酔ったふりの歌/ });
    const songCount = (): HTMLElement => screen.getByTestId('song');

    it('最初は、襟の守りが1枚、酔ったふりの歌は0回分で、歌のボタンは押せない', () => {
      renderGame();

      expect(collar()).toHaveTextContent('1');
      expect(songCount()).toHaveTextContent('0');
      expect(songButton()).toBeDisabled();
    });

    describe('襟の守り', () => {
      it('危険マスに入ると、守りが身代わりになって続き、そのことを知らせる', () => {
        renderGame();

        playSequence('・・');

        expect(status()).toHaveTextContent('残り 10 手');
        expect(collar()).toHaveTextContent('0');
        expect(screen.getByTestId('guarded')).toHaveTextContent('襟の守りが身代わりになった。');
      });

      it('知らせは、次の手で消える', () => {
        renderGame();
        playSequence('・・');

        pressKey('ArrowDown');

        expect(screen.queryByTestId('guarded')).not.toBeInTheDocument();
      });

      it('経文は画面に出さない（名前だけ）', () => {
        renderGame();
        playSequence('・・');

        expect(document.body).not.toHaveTextContent(/陀羅尼|尊勝/);
      });
    });

    describe('酔ったふりの歌', () => {
      // 傘・目・狐を続けて見覚えると、歌を1回分もらう（6手目のあと、プレイヤーは右端の (6,3)）
      const earnSong = (): void => playSequence('↓→・↑→→');

      it('新しい種を3体見覚えると、1回分もらい、ボタンが押せるようになる', () => {
        renderGame();

        earnSong();

        expect(songCount()).toHaveTextContent('1');
        expect(songButton()).toBeEnabled();
        expect(songButton()).toHaveAttribute('aria-pressed', 'false');
      });

      it('ボタンを押すと構えになり、冒頭の「カタシハヤ」だけを出す', () => {
        renderGame();
        earnSong();

        fireEvent.click(songButton());

        expect(songButton()).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByTestId('song-chant')).toHaveTextContent('カタシハヤ');
        expect(songCount()).toHaveTextContent('1');
      });

      it('もう一度押すと、構えをやめる', () => {
        renderGame();
        earnSong();

        fireEvent.click(songButton());
        fireEvent.click(songButton());

        expect(songButton()).toHaveAttribute('aria-pressed', 'false');
        expect(screen.queryByTestId('song-chant')).not.toBeInTheDocument();
      });

      it('構えてから打った手は、危険マスに入っても見つからず、守りも減らない。歌は1回分減る', () => {
        renderGame();
        earnSong();
        // 7手目に安全なのは下だけ。上の (6,2) は危険マス
        expect(nextDangerKeys()).toContain('6,2');

        fireEvent.click(songButton());
        pressKey('ArrowUp');

        expect(playerPosition()).toBe('6,2');
        expect(status()).toHaveTextContent('残り 5 手');
        expect(collar()).toHaveTextContent('1');
        expect(songCount()).toHaveTextContent('0');
        expect(songButton()).toHaveAttribute('aria-pressed', 'false');
        expect(screen.queryByTestId('guarded')).not.toBeInTheDocument();
      });

      it('構えずに同じ手を打つと、守りが身代わりになる', () => {
        renderGame();
        earnSong();

        pressKey('ArrowUp');

        expect(collar()).toHaveTextContent('0');
        expect(songCount()).toHaveTextContent('1');
      });

      it('入れないマスへ打った手では、構えたままで、歌は減らない', () => {
        renderGame();
        earnSong();

        fireEvent.click(songButton());
        pressKey('ArrowRight');

        expect(playerPosition()).toBe('6,3');
        expect(songButton()).toHaveAttribute('aria-pressed', 'true');
        expect(songCount()).toHaveTextContent('1');
      });

      it('歌いながら打った手は、ログに印が残る', () => {
        renderGame();
        earnSong();

        fireEvent.click(songButton());
        pressKey('ArrowUp');

        expect(storedLogs()[0].turns[6]).toMatchObject({ step: 7, action: 'up', song: true });
      });
    });
  });

  describe('今夜の最善点', () => {
    const bestScore = (): HTMLElement | null => screen.queryByTestId('best-score');

    it('遊んでいるあいだは表示しない', () => {
      renderGame();

      playSequence('↓');

      expect(bestScore()).not.toBeInTheDocument();
    });

    it('生き延びたあと、今夜の最善点と、自分の得点の割合を表示する', () => {
      renderGame();

      playSequence('↓↓↓・・・・・・・・・');

      expect(bestScore()).toHaveTextContent('今夜の最善点 410 点');
      expect(bestScore()).toHaveTextContent('あなたは 50 点（12%）');
    });

    it('最善の手順で生き延びると 100% になる', () => {
      renderGame();

      playSequence('↓→・↑→→↓↑↑←←↓');

      expect(bestScore()).toHaveTextContent('あなたは 410 点（100%）');
    });

    it('見つかったあとにも表示する', () => {
      renderGame();

      // 5手目は襟の守りが身代わりになり、6手目に目の視線の先へ入って見つかる
      playSequence('↓→・↑←→');

      expect(bestScore()).toHaveTextContent('今夜の最善点 410 点');
      expect(bestScore()).toHaveTextContent('あなたは 100 点（24%）');
    });

    it('「もう一度」で消える', () => {
      renderGame();
      playSequence('・・・');

      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));

      expect(bestScore()).not.toBeInTheDocument();
    });
  });

  describe('盤面の番号と、別の盤面', () => {
    it('盤面の番号（シード）を表示する', () => {
      renderGame({ seed: 20261225 });

      expect(screen.getByTestId('seed')).toHaveTextContent('20261225');
    });

    it('「別の盤面」を押すと、親に知らせる', () => {
      const onNextBoard = jest.fn();
      renderGame({ onNextBoard });

      fireEvent.click(screen.getByRole('button', { name: '別の盤面' }));

      expect(onNextBoard).toHaveBeenCalledTimes(1);
    });
  });
});
