import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { AkatsukiGame, BEST_SCORE_DELAY_MS, BEST_SCORE_SLICE_MS, runBestScoreSlice } from './AkatsukiGame';
import type { BestScoreJob } from './AkatsukiGame';
import { PLAY_LOG_KEY, playLogStorage } from '../../infrastructure/play-log-storage';
import { EDOKORO_KEY, edokoroStorage } from '../../infrastructure/edokoro-storage';
import { RECORD_KEY, recordStorage } from '../../infrastructure/record-storage';
import type { HourBoard } from '../../domain/hour-board';
import { FAN_HINTS } from '../../domain/hints';
import type { BestNight, HourScore } from '../../domain/hour-scores';
import { CAUGHT_LINES, EDOKORO_SCENES, ENDINGS, HOUR_SCENES, ZUKAN_NOTES } from '../../domain/story';
import { BOARD_BASE, FIXED_BOAR_HOUR } from '../../test-helpers';

/** 最善点と、その刻ごとの成績 */
const bestOf = (score: number, hours: ReadonlyArray<HourScore> = []): BestNight => ({ score, hours });

// 固定の盤面（最善は 410 点）で遊ぶ
const renderGame = (props: Partial<React.ComponentProps<typeof AkatsukiGame>> = {}): void => {
  render(<AkatsukiGame boards={[FIXED_BOAR_HOUR]} bestScore={bestOf(410)} seed={1} repository={playLogStorage} records={recordStorage} edokoro={edokoroStorage} showDevLog={false} {...props} />);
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

// styled-components が head に書き出したスタイルの全文
const styleText = (): string => [...document.querySelectorAll('style')].map((style) => style.textContent ?? '').join('\n');

const nextDangerKeys = (): ReadonlyArray<string> => keysOf('[data-danger="next"]');
const rangeKeys = (yokai: string): ReadonlyArray<string> => keysOf(`[data-range="${yokai}"]`);

const SYMBOL_KEYS: Readonly<Record<string, string>> = { '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight' };

const pressKey = (key: string): boolean => fireEvent.keyDown(window, { key });
const waitOnce = (): boolean => fireEvent.click(screen.getByRole('button', { name: 'どっこいしょ' }));
/** 「↓→・↑」のような入力列を打つ（・は待機） */
const playSequence = (sequence: string): void =>
  [...sequence].forEach((symbol) => (symbol === '・' ? waitOnce() : pressKey(SYMBOL_KEYS[symbol])));

/** 次の刻へ進み、刻の場面を飛ばして、盤面に入る */
const goToNextHour = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name: `${name}の刻へ` }));
  fireEvent.click(screen.getByRole('button', { name: '辻へ出る' }));
};

/** いま出している場面の番号と本文。場面でなければ undefined */
const sceneId = (): string | undefined => screen.queryByTestId('scene')?.dataset.scene;
const sceneText = (): string | null | undefined => screen.queryByTestId('scene-text')?.textContent;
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

    describe('スワイプ', () => {
      const board = (): HTMLElement => screen.getByRole('group', { name: '辻の盤面' });
      const swipeOnBoard = (dx: number, dy: number): void => {
        fireEvent.touchStart(board(), { touches: [{ clientX: 200, clientY: 300 }] });
        fireEvent.touchEnd(board(), { changedTouches: [{ clientX: 200 + dx, clientY: 300 + dy }] });
      };

      it.each([
        ['上', 0, -40, '3,2'],
        ['下', 0, 40, '3,4'],
        ['左', -40, 0, '2,3'],
        ['右', 40, 0, '4,3'],
      ])('盤面の上で%sへ 40px なぞると、その向きに1マス動く', (_name, dx, dy, expected) => {
        renderGame();

        swipeOnBoard(dx, dy);

        expect(playerPosition()).toBe(expected);
        expect(status()).toHaveTextContent('残り 11 手');
      });

      it('30px に満たない動きでは、動かない', () => {
        renderGame();

        swipeOnBoard(0, 29);

        expect(playerPosition()).toBe('3,3');
        expect(status()).toHaveTextContent('残り 12 手');
      });

      it('スワイプの直後に届くクリックでは、もう1手動かない', () => {
        renderGame();

        swipeOnBoard(0, 40);
        fireEvent.click(cellAt(3, 5));

        expect(playerPosition()).toBe('3,4');
        expect(status()).toHaveTextContent('残り 11 手');
      });

      it('歌を構えていれば、スワイプの手も歌いながら打つ', () => {
        renderGame();
        playSequence('↓→・↑→→');
        fireEvent.click(screen.getByRole('button', { name: /酔ったふりの歌/u }));

        swipeOnBoard(0, 40);

        expect(screen.getByTestId('song')).toHaveTextContent('0');
      });

      it('盤面の上では、指の動きで画面を動かさない（touch-action: none）', () => {
        renderGame();

        expect(styleText()).toMatch(/touch-action:\s*none/u);
      });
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

    describe('次の3手分の位置', () => {
      const trailOf = (ahead: string): ReadonlyArray<string> => keysOf(`[data-trail~="${ahead}"]`);

      it('札にマウスを乗せると、その妖怪が1手先・2手先・3手先にいるマスに、数字を薄く出す', () => {
        renderGame();

        fireEvent.mouseEnter(pieceOf('oni'));

        // 鬼は右端の (6,2) から、西へ1マスずつ進む
        expect([trailOf('1'), trailOf('2'), trailOf('3')]).toEqual([['5,2'], ['4,2'], ['3,2']]);
        expect(cellAt(5, 2)).toHaveTextContent('1');
        expect(cellAt(5, 2)).toHaveAccessibleName(expect.stringContaining('見ている妖怪の1手先'));
      });

      it('マウスを離すと、消える', () => {
        renderGame();
        fireEvent.mouseEnter(pieceOf('oni'));

        fireEvent.mouseLeave(pieceOf('oni'));

        expect(document.querySelectorAll('[data-trail]')).toHaveLength(0);
      });

      it('見ている妖怪のぶんだけを出す', () => {
        renderGame();
        playSequence('↓↓');

        fireEvent.mouseEnter(pieceOf('kasa'));

        expect(document.querySelectorAll('[data-trail]')).toHaveLength(3);
        expect(trailOf('1')).toEqual(rangeKeys('kasa').slice(-1));
      });

      it('刻の残りの手数より先は、出さない', () => {
        renderGame();
        playSequence('↓→・↑→→↓↑↑←');

        fireEvent.mouseEnter(document.querySelector<HTMLElement>('[data-piece="yokai"]') as HTMLElement);

        // 残り2手なので、2手先まで
        expect(trailOf('3')).toEqual([]);
        expect(document.querySelectorAll('[data-trail]').length).toBeLessThanOrEqual(2);
      });

      it('夜が終わったあとは、出さない', () => {
        renderGame();
        playSequence('・・・');

        const piece = document.querySelector<HTMLElement>('[data-piece="yokai"]');
        if (piece) fireEvent.mouseEnter(piece);

        expect(document.querySelectorAll('[data-trail]')).toHaveLength(0);
      });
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

      expect(status()).toHaveTextContent('夜明けまで生き延びた。');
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
        { hour: 'boar', step: 1, action: 'down', safeMoves: 4, memorizeMoves: 0, sighted: [] },
        { hour: 'boar', step: 2, action: 'right', safeMoves: 4, memorizeMoves: 0, sighted: [] },
        { hour: 'boar', step: 3, action: 'wait', safeMoves: 4, memorizeMoves: 0, sighted: [] },
        { hour: 'boar', step: 4, action: 'up', safeMoves: 5, memorizeMoves: 1, sighted: ['kasa'] },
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

      it('身代わりになった手では、盤面の明かりが1度だけ消えて戻る（繰り返さない）', () => {
        renderGame();
        const board = (): HTMLElement => screen.getByRole('group', { name: '辻の盤面' });
        expect(board()).not.toHaveAttribute('data-guarded');

        playSequence('・・');

        expect(board()).toHaveAttribute('data-guarded', 'true');
        // 1度だけ（繰り返しの回数が 1）。動きを減らす設定では、演出をしない
        expect(styleText()).toMatch(/animation:\s*\S+ 900ms ease-out 1;/u);
        expect(styleText()).toMatch(/@media \(prefers-reduced-motion:\s*reduce\)\s*\{[^}]*animation:\s*none/u);
      });

      it('次の手では、明かりの演出も消える', () => {
        renderGame();
        playSequence('・・');

        pressKey('ArrowDown');

        expect(screen.getByRole('group', { name: '辻の盤面' })).not.toHaveAttribute('data-guarded');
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

      describe('構えと、歌の手の見せ方', () => {
        const board = (): HTMLElement => screen.getByRole('group', { name: '辻の盤面' });
        const ring = (): Element | null => document.querySelector('[data-song-ring]');
        const passage = (): HTMLElement | null => screen.queryByTestId('song-passage');

        it('構えているあいだは、危険の印を薄くし、効かないのは次の1手だけと知らせる。危険なマスは変わらず、やめるとすぐ戻る', () => {
          renderGame();
          earnSong();
          const danger = nextDangerKeys();
          expect(danger.length).toBeGreaterThan(0);
          expect(board()).not.toHaveAttribute('data-calmed');

          fireEvent.click(songButton());

          expect(board()).toHaveAttribute('data-calmed', 'true');
          expect(nextDangerKeys()).toEqual(danger);
          expect(screen.getByTestId('song-chant')).toHaveTextContent('次の1手だけ');
          expect(document.querySelector('[data-danger="next"]')?.getAttribute('aria-label')).toContain('次の手で危険（歌の1手だけ効かない）');

          fireEvent.click(songButton());

          expect(board()).not.toHaveAttribute('data-calmed');
          expect(nextDangerKeys()).toEqual(danger);
        });

        it('歌いながら危険の中へ打つと、墨の輪が出て、抜けたことを1行残す。危険の印はすぐ元に戻り、次の手で輪も文も消える', () => {
          renderGame();
          earnSong();
          fireEvent.click(songButton());
          expect(nextDangerKeys()).toContain('6,3');

          playSequence('・');

          expect(ring()).toBeInTheDocument();
          expect(ring()).toHaveAttribute('aria-hidden', 'true');
          expect(passage()).toHaveTextContent('酔ったふりで、危険の中を抜けた。');
          expect(board()).not.toHaveAttribute('data-calmed');

          playSequence('・');
          expect(ring()).not.toBeInTheDocument();
          expect(passage()).not.toBeInTheDocument();
        });

        it('危険のないところへ歌っても、危険の中を抜けたとは言わない', () => {
          renderGame();
          earnSong();
          fireEvent.click(songButton());
          expect(nextDangerKeys()).not.toContain('6,4');

          playSequence('↓');

          expect(passage()).toHaveTextContent('酔ったふりで、通りすぎた。');
        });

        it('歌わずに打った手では、輪も文も出さない', () => {
          renderGame();
          earnSong();

          playSequence('↑');

          expect(ring()).not.toBeInTheDocument();
          expect(passage()).not.toBeInTheDocument();
        });

        it('動きを減らす設定では、輪を広げない', () => {
          renderGame();
          earnSong();
          fireEvent.click(songButton());
          playSequence('↑');

          expect(styleText()).toMatch(/prefers-reduced-motion:\s?reduce\)\{[^}]*animation:none;transform:scale/u);
        });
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

  describe('今夜の最善点を、あとから数えるとき（関数で渡す）', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('遊んでいるあいだは数えない', () => {
      const countBestScore = jest.fn(() => bestOf(570));
      renderGame({ bestScore: countBestScore });

      playSequence('↓→');
      act(() => {
        jest.runOnlyPendingTimers();
      });

      expect(countBestScore).not.toHaveBeenCalled();
    });

    it('夜が終わると、まず「数えている」と出し、そのあとで最善点と割合を出す', () => {
      const countBestScore = jest.fn(() => bestOf(570));
      renderGame({ bestScore: countBestScore });

      playSequence('・・・');

      expect(screen.getByTestId('best-score')).toHaveTextContent('今夜の最善点を数えている…');
      act(() => {
        jest.runOnlyPendingTimers();
      });
      expect(screen.getByTestId('best-score')).toHaveTextContent('今夜の最善点 570 点。あなたは 0 点（0%）');
      expect(countBestScore).toHaveBeenCalledTimes(1);
    });

    it('結果の表示が先に描かれるよう、決めた待ち時間が過ぎるまでは数え始めない', () => {
      const countBestScore = jest.fn(() => bestOf(570));
      renderGame({ bestScore: countBestScore });
      playSequence('・・・');

      act(() => {
        jest.advanceTimersByTime(BEST_SCORE_DELAY_MS - 1);
      });
      expect(countBestScore).not.toHaveBeenCalled();
      expect(status()).toHaveTextContent('見つかった。');
      expect(screen.getByTestId('caught-line')).toBeInTheDocument();

      act(() => {
        jest.advanceTimersByTime(1);
      });
      expect(countBestScore).toHaveBeenCalledTimes(1);
    });

    it('1コマ（約17ミリ秒）より長く待つ', () => {
      expect(BEST_SCORE_DELAY_MS).toBeGreaterThanOrEqual(34);
    });

    it('数え始める前に「もう一度」を押したら、数えない', () => {
      const countBestScore = jest.fn(() => bestOf(570));
      renderGame({ bestScore: countBestScore });
      playSequence('・・・');

      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));
      act(() => {
        jest.runOnlyPendingTimers();
      });

      expect(countBestScore).not.toHaveBeenCalled();
    });

    it('夜明けまで生き延びたときも、結末を先に出してから数える', () => {
      const countBestScore = jest.fn(() => bestOf(570));
      renderGame({ bestScore: countBestScore });

      playSequence('↓→・↑→→↓↑↑←←↓');

      expect(screen.getByTestId('ending')).toBeInTheDocument();
      expect(screen.getByTestId('best-score')).toHaveTextContent('今夜の最善点を数えている…');
      expect(countBestScore).not.toHaveBeenCalled();
      act(() => {
        jest.runOnlyPendingTimers();
      });
      expect(screen.getByTestId('best-score')).toHaveTextContent('あなたは 410 点（72%）');
    });
  });
});

describe('今夜の最善点を、小分けに数えるとき', () => {
  /** n 回区切ってから score を返す計算 */
  const jobOf = (pauses: number, score: number, onStep: () => void = () => undefined) =>
    function* job(): Generator<undefined, BestNight, undefined> {
      for (let index = 0; index < pauses; index += 1) {
        onStep();
        yield undefined;
      }
      return bestOf(score);
    };

  describe('runBestScoreSlice', () => {
    // 呼ぶたびに stepMs 進む時計
    const clockOf = (stepMs: number): (() => number) => {
      const clock = { now: 0 };
      return () => {
        clock.now += stepMs;
        return clock.now;
      };
    };

    it('決めた長さのあいだだけ進めて、終わっていなければ undefined を返す', () => {
      const onStep = jest.fn();
      const job: BestScoreJob = jobOf(100, 570, onStep)();

      expect(runBestScoreSlice(job, 8, clockOf(2))).toBeUndefined();
      // 2ミリ秒ずつ進む時計で、8ミリ秒ぶん
      expect(onStep.mock.calls.length).toBeGreaterThanOrEqual(3);
      expect(onStep.mock.calls.length).toBeLessThanOrEqual(5);
    });

    it('どんなに遅くても、1度に1歩は進む', () => {
      const onStep = jest.fn();
      const job: BestScoreJob = jobOf(3, 570, onStep)();

      runBestScoreSlice(job, 8, clockOf(1000));

      expect(onStep).toHaveBeenCalledTimes(1);
    });

    it('終わったら、最善点を返す', () => {
      expect(runBestScoreSlice(jobOf(3, 570)(), 8, clockOf(0))).toEqual(bestOf(570));
      expect(runBestScoreSlice(jobOf(0, 0)(), 8, clockOf(0))).toEqual(bestOf(0));
    });

    it('続きから進められる', () => {
      const job: BestScoreJob = jobOf(3, 570)();
      const clock = clockOf(1000);

      expect([runBestScoreSlice(job, 8, clock), runBestScoreSlice(job, 8, clock), runBestScoreSlice(job, 8, clock)]).toEqual([
        undefined,
        undefined,
        undefined,
      ]);
      expect(runBestScoreSlice(job, 8, clock)).toEqual(bestOf(570));
    });
  });

  describe('画面', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      // 呼ぶたびに 5 ミリ秒進む時計（1度に続けて進めるのは 8 ミリ秒まで ＝ 2歩ずつ）
      const clock = { now: 0 };
      jest.spyOn(performance, 'now').mockImplementation(() => {
        clock.now += 5;
        return clock.now;
      });
    });

    afterEach(() => {
      jest.restoreAllMocks();
      jest.useRealTimers();
    });

    const tick = (ms: number): void => {
      act(() => {
        jest.advanceTimersByTime(ms);
      });
    };
    const bestScore = (): HTMLElement => screen.getByTestId('best-score');

    it('1度に続けて進めるのは、数ミリ秒', () => {
      expect(BEST_SCORE_SLICE_MS).toBeGreaterThan(0);
      expect(BEST_SCORE_SLICE_MS).toBeLessThanOrEqual(10);
    });

    it('計算の途中では「数えている」のまま、区切りごとに画面へ制御を返し、終わると最善点を出す', () => {
      const onStep = jest.fn();
      renderGame({ bestScore: jobOf(7, 570, onStep) });
      playSequence('・・・');

      tick(BEST_SCORE_DELAY_MS);
      // 最初のひと区切りでは、終わらない
      expect(onStep.mock.calls.length).toBeGreaterThan(0);
      expect(onStep.mock.calls.length).toBeLessThan(7);
      expect(bestScore()).toHaveTextContent('今夜の最善点を数えている…');

      // （にせの時計は、タイマーの中で頼んだ 0 ミリ秒後を 1 ミリ秒後として扱う）
      tick(1);
      expect(bestScore()).toHaveTextContent('今夜の最善点を数えている…');

      Array.from({ length: 10 }).forEach(() => tick(1));
      expect(onStep).toHaveBeenCalledTimes(7);
      expect(bestScore()).toHaveTextContent('今夜の最善点 570 点。あなたは 0 点（0%）');
    });

    it('数えている途中でも、ボタンが効く（「もう一度」で、数えるのをやめて最初から）', () => {
      const onStep = jest.fn();
      renderGame({ bestScore: jobOf(50, 570, onStep) });
      playSequence('・・・');
      tick(BEST_SCORE_DELAY_MS);
      const stepsBefore = onStep.mock.calls.length;

      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));
      // 三扇に届いた夜なので、絵所の場面をはさむ
      pressKey('Escape');
      Array.from({ length: 10 }).forEach(() => tick(1));

      expect(status()).toHaveTextContent('残り 12 手');
      expect(screen.queryByTestId('best-score')).not.toBeInTheDocument();
      expect(onStep).toHaveBeenCalledTimes(stepsBefore);
    });

    it('数え終わったら、同じ夜のあいだは数え直さない', () => {
      const start = jest.fn(jobOf(2, 570));
      renderGame({ bestScore: start });
      playSequence('・・・');

      Array.from({ length: 10 }).forEach(() => tick(BEST_SCORE_DELAY_MS));

      expect(bestScore()).toHaveTextContent('今夜の最善点 570 点');
      expect(start).toHaveBeenCalledTimes(1);
    });
  });
});

describe('見た目だけの目印（大路・小路・格子戸）', () => {
  const RAT_HOUR: HourBoard = { ...FIXED_BOAR_HOUR, hour: 'rat', terrainAt: () => 'ground' };
  const OX_HOUR: HourBoard = { ...FIXED_BOAR_HOUR, hour: 'ox', terrainAt: () => 'ground' };
  const roadKeys = (kind: string): ReadonlyArray<string> => keysOf(`[data-road="${kind}"]`);
  const board = (): HTMLElement => screen.getByRole('group', { name: '辻の盤面' });

  it('亥の刻は、右端の列（塀の下の6マス）が大路', () => {
    renderGame();

    expect(roadKeys('oji')).toEqual(['6,1', '6,2', '6,3', '6,4', '6,5', '6,6']);
    expect(roadKeys('koji')).toEqual([]);
    expect(cellAt(6, 4)).toHaveAccessibleName(expect.stringContaining('大路'));
  });

  it('築地塀と門には、道の目印を付けない（通れないマスと見分ける）', () => {
    renderGame();

    expect(cellAt(6, 0)).toHaveAttribute('data-terrain', 'wall');
    expect(cellAt(6, 0)).not.toHaveAttribute('data-road');
    expect(document.querySelectorAll('[data-road]:not([data-terrain="ground"])')).toHaveLength(0);
  });

  it('子の刻は、まんなかの縦1本が大路、横の2本が小路', () => {
    renderGame({ boards: [RAT_HOUR] });

    expect(roadKeys('oji')).toHaveLength(7);
    expect(roadKeys('oji').every((key) => key.startsWith('3,'))).toBe(true);
    expect(roadKeys('koji')).toHaveLength(12);
    expect(cellAt(0, 1)).toHaveAccessibleName(expect.stringContaining('小路'));
  });

  it('格子戸の飾りは、子の刻の盤面の外枠にだけ出す', () => {
    renderGame({ boards: [RAT_HOUR] });

    expect(board()).toHaveAttribute('data-lattice', 'true');
    // マスの中には、何も足さない
    expect(cellAt(0, 0).children).toHaveLength(0);
  });

  it('亥の刻と丑の刻には、格子戸の飾りを出さない。丑の刻には道の目印も無い', () => {
    renderGame();
    expect(board()).not.toHaveAttribute('data-lattice');

    document.body.innerHTML = '';
    renderGame({ boards: [OX_HOUR] });

    expect(board()).not.toHaveAttribute('data-lattice');
    expect(document.querySelectorAll('[data-road]')).toHaveLength(0);
  });

  it('道の目印があっても、どのマスも入れる（道でないマスへも動ける）', () => {
    renderGame({ boards: [RAT_HOUR] });

    fireEvent.click(cellAt(2, 3));

    expect(playerPosition()).toBe('2,3');
    expect(cellAt(2, 3)).not.toHaveAttribute('data-road');
  });

  it('地の模様は、黒と漆黒だけで描く（道でない地面は漆黒の点。朱や生成りを地に使わない）', () => {
    renderGame({ boards: [RAT_HOUR] });

    const patterns = styleText().match(/radial-gradient\([^)]*\)/gu) ?? [];
    expect(patterns.length).toBeGreaterThan(0);
    expect(patterns.every((pattern) => pattern.includes('#0d0015') && !pattern.includes('#eb6101') && !pattern.includes('#fbfaf5'))).toBe(true);
  });

  it('次の手で危険なマスの印は、道の上でも、これまでどおり出る', () => {
    renderGame();
    playSequence('↓↓');

    const dangerOnRoad = [...document.querySelectorAll<HTMLElement>('[data-danger="next"]')];
    expect(dangerOnRoad.length).toBeGreaterThan(0);
    dangerOnRoad.forEach((cell) => expect(cell).toHaveTextContent('×'));
  });
});

describe('盤の地の絵', () => {
  const board = (): HTMLElement => screen.getByRole('group', { name: '辻の盤面' });

  beforeEach(() => {
    localStorage.clear();
  });

  it('絵を読み込めていない刻は、いままでの盤面のまま', () => {
    renderGame({ floors: new Set(['rat']) });

    expect(board()).not.toHaveAttribute('data-floor');
  });

  it('絵を敷いても、地形・危険・「×」・手の打ち方は変わらない', () => {
    renderGame();
    const looks = (): ReadonlyArray<string | null> => [...document.querySelectorAll('[data-x]')].map((cell) => `${cell.getAttribute('aria-label')}${cell.textContent}`);
    playSequence('↓→');
    const plain = looks();
    cleanup();
    localStorage.clear();

    renderGame({ floors: new Set(['boar']) });
    playSequence('↓→');

    expect(board()).toHaveAttribute('data-floor', 'boar');
    expect(looks()).toEqual(plain);
  });
});

describe('AkatsukiGame（四刻の通し）', () => {
  const hourLabel = (): HTMLElement => screen.getByTestId('hour');
  const gameStatus = (): string | null | undefined => document.querySelector('[data-status]')?.getAttribute('data-status');
  // 固定の盤面を 410 点で生き延びる入力列（傘・目・狐を見覚え、歌を1回分もらう）
  const CLEAR_FIXED = '↓→・↑→→↓↑↑←←↓';

  beforeEach(() => {
    localStorage.clear();
  });

  describe('刻の告げ', () => {
    it('いまの刻と場所を体言止めで告げ、何番目の刻かを添える', () => {
      renderGame({ boards: [FIXED_BOAR_HOUR, { ...FIXED_BOAR_HOUR, hour: 'rat' }] });

      expect(hourLabel()).toHaveTextContent('亥の刻。美福門の前。（1/2）');
    });
  });

  describe('刻の変わり目', () => {
    const TWO_HOURS: ReadonlyArray<HourBoard> = [FIXED_BOAR_HOUR, { ...FIXED_BOAR_HOUR, hour: 'rat' }];
    const nextHourButton = (): HTMLElement | null => screen.queryByRole('button', { name: '子の刻へ' });

    it('遊んでいるあいだは、次の刻へのボタンがない', () => {
      renderGame({ boards: TWO_HOURS });

      expect(nextHourButton()).not.toBeInTheDocument();
    });

    it('刻を生き延びると、そのことを表示し、次の刻へのボタンを出す。最善点はまだ出さない', () => {
      renderGame({ boards: TWO_HOURS });

      playSequence(CLEAR_FIXED);

      expect(status()).toHaveTextContent('亥の刻、12手を生き延びた。');
      expect(gameStatus()).toBe('hour-cleared');
      expect(nextHourButton()).toBeInTheDocument();
      expect(screen.queryByTestId('best-score')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'どっこいしょ' })).toBeDisabled();
    });

    it('次の刻へ進むと、新しい盤面の開始位置と手数に戻り、得点・見覚えた妖怪・御札を持ち越す', () => {
      renderGame({ boards: TWO_HOURS });
      playSequence(CLEAR_FIXED);

      goToNextHour('子');

      expect(hourLabel()).toHaveTextContent('子の刻。東洞院。（2/2）');
      expect(gameStatus()).toBe('playing');
      expect(status()).toHaveTextContent('残り 12 手');
      expect(playerPosition()).toBe('3,3');
      expect(score()).toHaveTextContent('410');
      expect(within(memorizedList()).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['傘', '目', '狐']);
      expect(screen.getByTestId('collar')).toHaveTextContent('1');
      expect(screen.getByTestId('song')).toHaveTextContent('1');
      expect(nextHourButton()).not.toBeInTheDocument();
    });

    it('次の刻では、前の刻で見覚えた妖怪は 10 点にしかならない', () => {
      renderGame({ boards: TWO_HOURS });
      playSequence(CLEAR_FIXED);
      goToNextHour('子');

      // 4手目に傘をもう一度
      playSequence('↓→・↑');

      expect(score()).toHaveTextContent('420');
    });

    it('最後の刻を生き延びると、夜明けになり、今夜の最善点を出す', () => {
      renderGame({ boards: TWO_HOURS, bestScore: bestOf(1000) });
      playSequence(CLEAR_FIXED);
      goToNextHour('子');

      playSequence('↓↓↓・・・・・・・・・');

      expect(status()).toHaveTextContent('夜明けまで生き延びた。');
      expect(gameStatus()).toBe('survived');
      expect(screen.getByTestId('best-score')).toHaveTextContent('今夜の最善点 1000 点。あなたは 460 点（46%）');
    });

    it('2つ目の刻で見つかっても、最善点を出す。「もう一度」で亥の刻からやり直す', () => {
      renderGame({ boards: TWO_HOURS, bestScore: bestOf(1000) });
      playSequence(CLEAR_FIXED);
      goToNextHour('子');
      playSequence('・・・');
      expect(status()).toHaveTextContent('見つかった。');
      expect(screen.getByTestId('best-score')).toHaveTextContent('あなたは 410 点（41%）');

      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));
      // 三扇に届いた夜なので、絵所の場面をはさむ
      pressKey('Escape');

      expect(hourLabel()).toHaveTextContent('亥の刻');
      expect(score()).toHaveTextContent('0');
      expect(status()).toHaveTextContent('残り 12 手');
    });

    it('判定用のログは、刻をまたいで1回ぶんにまとめ、手番ごとに刻を残す', () => {
      renderGame({ boards: TWO_HOURS });
      playSequence(CLEAR_FIXED);
      goToNextHour('子');

      playSequence('↓');

      const [log] = storedLogs();
      expect(storedLogs()).toHaveLength(1);
      expect(log.status).toBe('playing');
      expect(log.turns).toHaveLength(13);
      expect(log.turns[11]).toMatchObject({ hour: 'boar', step: 12 });
      expect(log.turns[12]).toMatchObject({ hour: 'rat', step: 1 });
    });
  });

  describe('行列と辻の妖怪の見分け', () => {
    // 傘が3行目を西へ歩き、天狗が (1,5) にいる
    const withTengu: HourBoard = {
      ...BOARD_BASE,
      hour: 'tiger',
      turnLimit: 6,
      playerStart: { x: 3, y: 5 },
      terrainAt: (position) => (position.x === 0 && position.y === 6 ? 'pine' : 'ground'),
      path: [6, 5, 4, 3, 2, 1, 0].map((x) => ({ x, y: 2 })),
      members: [{ yokai: 'kasa', delay: 0 }],
      tsuji: { kind: 'ten', position: { x: 1, y: 5 } },
      sunriseTurns: 3,
    };

    it('行列の妖怪は procession、辻の妖怪は tsuji の印が付く（枠は角丸と四角）', () => {
      renderGame({ boards: [withTengu] });

      expect(pieceOf('kasa')).toHaveAttribute('data-kind', 'procession');
      expect(pieceOf('ten')).toHaveAttribute('data-kind', 'tsuji');
      expect(pieceOf('ten')).toHaveTextContent('天');
      expect(getComputedStyle(pieceOf('kasa').firstElementChild ?? pieceOf('kasa')).borderRadius).toBe('8px');
      expect(getComputedStyle(pieceOf('ten').firstElementChild ?? pieceOf('ten')).borderRadius).toBe('0');
    });

    it('天狗の危険マスは、上下左右にちょうど3マス離れたマス', () => {
      renderGame({ boards: [withTengu] });

      expect(nextDangerKeys()).toEqual(expect.arrayContaining(['1,2', '4,5', '1,5']));
      expect(nextDangerKeys()).not.toContain('2,5');
    });

    it('天狗の隣で手を終えると、見覚える', () => {
      renderGame({ boards: [withTengu] });

      playSequence('←');

      expect(within(memorizedList()).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['天']);
      expect(pieceOf('ten')).toHaveAttribute('data-alerted', 'true');
    });

    it('松の木のマスは pine で、入れない', () => {
      renderGame({ boards: [{ ...withTengu, playerStart: { x: 0, y: 5 } }] });

      expect(cellAt(0, 6)).toHaveAttribute('data-terrain', 'pine');
      expect(cellAt(0, 6)).toHaveTextContent('松');
      playSequence('↓');
      expect(playerPosition()).toBe('0,5');
    });

    it('最後の3手で、東の列から順に朝日が差し、差したマスの妖怪は盤面から消える', () => {
      renderGame({ boards: [withTengu] });
      const sunlitColumns = (): ReadonlyArray<string> => [...new Set(keysOf('[data-sunlit="true"]').map((key) => key.split(',')[0]))].sort();

      playSequence('↓・・');
      expect(sunlitColumns()).toEqual([]);
      playSequence('・');
      expect(sunlitColumns()).toEqual(['6']);
      playSequence('・');
      expect(sunlitColumns()).toEqual(['5', '6']);
      playSequence('・');
      expect(sunlitColumns()).toEqual(['4', '5', '6']);
    });
  });

  describe('川と橋', () => {
    const withRiver: HourBoard = {
      ...BOARD_BASE,
      hour: 'ox',
      turnLimit: 6,
      playerStart: { x: 3, y: 3 },
      terrainAt: (position) => (position.x !== 2 ? 'ground' : position.y === 4 ? 'bridge' : 'river'),
      path: [],
      members: [],
    };

    it('川のマスは river で入れず、橋のマスだけ渡れる', () => {
      renderGame({ boards: [withRiver] });

      expect(cellAt(2, 3)).toHaveAttribute('data-terrain', 'river');
      expect(cellAt(2, 4)).toHaveAttribute('data-terrain', 'bridge');
      expect(cellAt(2, 4)).toHaveTextContent('橋');
      playSequence('←');
      expect(playerPosition()).toBe('3,3');
      playSequence('↓←←');
      expect(playerPosition()).toBe('1,4');
    });
  });

  describe('送り狼', () => {
    const withOkami: HourBoard = {
      ...BOARD_BASE,
      hour: 'ox',
      turnLimit: 8,
      playerStart: { x: 3, y: 3 },
      terrainAt: () => 'ground',
      path: [],
      members: [],
      tsuji: { kind: 'okami' },
    };

    it('2手目のあと、開始位置に現れ、2手前の位置をたどる（辻の妖怪の四角い枠）', () => {
      renderGame({ boards: [withOkami] });
      expect(document.querySelector('[data-yokai="okami"]')).not.toBeInTheDocument();

      playSequence('→→');
      expect(yokaiPosition('okami')).toBe('3,3');
      expect(pieceOf('okami')).toHaveAttribute('data-kind', 'tsuji');

      playSequence('↓');
      expect(yokaiPosition('okami')).toBe('4,3');
    });

    it('1度待機すると隣に来て、見覚える。次も待機すると襲われるので、いまいるマスが危険になる', () => {
      renderGame({ boards: [withOkami] });

      playSequence('→→・');

      expect(within(memorizedList()).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['狼']);
      expect(score()).toHaveTextContent('100');
      expect(pieceOf('okami')).not.toHaveAttribute('data-alerted');
      expect(nextDangerKeys()).toEqual(['5,3']);
    });

    it('待機を2手続けると、襟の守りが身代わりになり、3手続けると見つかる', () => {
      renderGame({ boards: [withOkami] });

      playSequence('→→・・');
      expect(screen.getByTestId('guarded')).toBeInTheDocument();
      expect(status()).toHaveTextContent('残り 4 手');

      playSequence('・');
      expect(status()).toHaveTextContent('見つかった。');
    });

    it('来た道を引き返すと、狼は足もとに重なる（襲われない）', () => {
      renderGame({ boards: [withOkami] });

      playSequence('→←→');

      expect(playerPosition()).toBe('4,3');
      expect(yokaiPosition('okami')).toBe('4,3');
      expect(status()).toHaveTextContent('残り 5 手');
    });
  });
});

describe('AkatsukiGame（文章・屏風・記録）', () => {
  const notes = (): ReadonlyArray<HTMLElement> => screen.queryAllByTestId('zukan-note');
  const storedRecord = (): unknown => JSON.parse(localStorage.getItem(RECORD_KEY) ?? 'null');
  const openByobu = (): boolean => fireEvent.click(screen.getByRole('button', { name: '屏風' }));
  const fanOf = (yokai: string): HTMLElement => {
    const fan = document.querySelector<HTMLElement>(`[data-fan="${yokai}"]`);
    if (!fan) throw new Error(`屏風に ${yokai} の扇がない`);
    return fan;
  };

  beforeEach(() => {
    localStorage.clear();
  });

  describe('見覚えの直後の図鑑文', () => {
    it('見覚えるまでは出さない', () => {
      renderGame();

      playSequence('↓→・');

      expect(notes()).toHaveLength(0);
    });

    it('新しい種を見覚えた直後に、その妖怪の札と図鑑文を出す', () => {
      renderGame();

      playSequence('↓→・↑');

      expect(notes()).toHaveLength(1);
      expect(notes()[0]).toHaveAttribute('data-yokai', 'kasa');
      expect(notes()[0]).toHaveTextContent(ZUKAN_NOTES.kasa);
    });

    it('図鑑文が出ていても、そのまま次の手を打てる。新しい見覚えのない手で消える', () => {
      renderGame();
      // 4・5・6手目に、傘・目・狐を続けて見覚える
      playSequence('↓→・↑→→');
      expect(notes().map((note) => note.getAttribute('data-yokai'))).toEqual(['kitsune']);

      playSequence('↓');

      expect(status()).toHaveTextContent('残り 5 手');
      expect(notes()).toHaveLength(0);
    });

    it('「閉じる」で消せる（飛ばせる）', () => {
      renderGame();
      playSequence('↓→・↑');

      fireEvent.click(screen.getByRole('button', { name: '図鑑文を閉じる' }));

      expect(notes()).toHaveLength(0);
    });

    it('閉じたあとでも、次に新しい種を見覚えたら、また出す', () => {
      renderGame();
      playSequence('↓→・↑');
      fireEvent.click(screen.getByRole('button', { name: '図鑑文を閉じる' }));

      // 5手目に目を見覚える
      playSequence('→');

      expect(notes().map((note) => note.getAttribute('data-yokai'))).toEqual(['me']);
    });

    it('見覚え済みの種にもう一度会っても、出さない', () => {
      renderGame({ boards: [FIXED_BOAR_HOUR, { ...FIXED_BOAR_HOUR, hour: 'rat' }] });
      playSequence('↓→・↑→→↓↑↑←←↓');
      goToNextHour('子');

      playSequence('↓→・↑');

      expect(score()).toHaveTextContent('420');
      expect(notes()).toHaveLength(0);
    });
  });

  describe('見つかったとき', () => {
    it('見つけた妖怪の一言と、「その夜の話は、ここで途切れる」を出す', () => {
      renderGame();

      // 開始位置で待ちつづけると、3手目に鬼に見つかる（2手目は襟の守りが身代わり）
      playSequence('・・・');

      expect(screen.getByTestId('caught-line')).toHaveAttribute('data-caught-by', 'oni');
      expect(screen.getByTestId('caught-line')).toHaveTextContent(`${CAUGHT_LINES.oni}その夜の話は、ここで途切れる。`);
      expect(screen.queryByTestId('ending')).not.toBeInTheDocument();
    });

    it('遊んでいるあいだは出さない', () => {
      renderGame();

      playSequence('↓');

      expect(screen.queryByTestId('caught-line')).not.toBeInTheDocument();
    });

    it('「もう一度」で消える', () => {
      renderGame();
      playSequence('・・・');

      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));

      expect(screen.queryByTestId('caught-line')).not.toBeInTheDocument();
    });
  });

  describe('結末（夜明けまで生き延びたとき）', () => {
    it('見覚えが3体までなら、白いままの屏風の結末', () => {
      renderGame();

      playSequence('↓→・↑→→↓↑↑←←↓');

      expect(screen.getByTestId('ending')).toHaveAttribute('data-ending', 'few');
      expect(screen.getByTestId('ending')).toHaveTextContent(ENDINGS.few);
      expect(document.querySelector('[data-art="ending-few"]')).toBeInTheDocument();
    });

    it('屏風が十二扇そろっている人には、白い屏風の文と絵を出さない', () => {
      const seen = ['oni', 'hi', 'kasa', 'biwa', 'wa', 'me', 'kubi', 'kitsune', 'neko', 'okami', 'ten', 'nue'];
      localStorage.setItem(RECORD_KEY, JSON.stringify({ seen, highScore: 0 }));
      renderGame();

      playSequence('↓→・↑→→↓↑↑←←↓');

      expect(screen.getByTestId('ending')).toHaveTextContent(/おれの顔を長いこと見ていた。$/u);
      expect(document.querySelector('[data-art]')).not.toBeInTheDocument();
    });

    it('見覚えが4〜8体なら、ところどころ空きの残る結末', () => {
      // 2つ目の刻には送り狼がいる。3手目の待機で隣に来るので、4体目として見覚える
      const second: HourBoard = { ...FIXED_BOAR_HOUR, hour: 'ox', tsuji: { kind: 'okami' } };
      renderGame({ boards: [FIXED_BOAR_HOUR, second] });
      playSequence('↓→・↑→→↓↑↑←←↓');
      goToNextHour('丑');

      playSequence('↓→・↑→→↓↑↑←←↓');

      expect(within(memorizedList()).getAllByRole('listitem')).toHaveLength(4);
      expect(screen.getByTestId('ending')).toHaveAttribute('data-ending', 'some');
      expect(screen.getByTestId('ending')).toHaveTextContent(ENDINGS.some);
    });

    it('刻の変わり目では、まだ結末を出さない', () => {
      renderGame({ boards: [FIXED_BOAR_HOUR, { ...FIXED_BOAR_HOUR, hour: 'rat' }] });

      playSequence('↓→・↑→→↓↑↑←←↓');

      expect(screen.queryByTestId('ending')).not.toBeInTheDocument();
    });
  });

  describe('屏風', () => {
    it('「屏風」を押すと、盤面の代わりに開き、「もどる」か Esc で、続きの盤面に戻る', () => {
      renderGame();
      playSequence('↓');
      expect(screen.queryByTestId('byobu')).not.toBeInTheDocument();

      openByobu();
      expect(screen.getByRole('region', { name: '屏風' })).toBeInTheDocument();
      expect(screen.queryByRole('group', { name: '辻の盤面' })).not.toBeInTheDocument();
      // 屏風を見ているあいだのキーは、1手にならない
      pressKey('ArrowDown');

      fireEvent.click(screen.getByRole('button', { name: 'もどる' }));
      expect(playerPosition()).toBe('3,4');
      expect(status()).toHaveTextContent('残り 11 手');
      expect(screen.getByRole('button', { name: '屏風' })).toHaveFocus();

      openByobu();
      pressKey('Escape');
      expect(screen.queryByTestId('byobu')).not.toBeInTheDocument();
    });

    it('六曲一双: 名簿の順に、右隻に6扇、左隻に6扇を並べる', () => {
      renderGame();

      openByobu();

      const fansOf = (name: string): ReadonlyArray<string | undefined> =>
        within(screen.getByRole('list', { name }))
          .getAllByRole('listitem')
          .map((fan) => fan.dataset.fan);
      expect(fansOf('右隻')).toEqual(['oni', 'hi', 'kasa', 'biwa', 'wa', 'me']);
      expect(fansOf('左隻')).toEqual(['kubi', 'kitsune', 'neko', 'okami', 'ten', 'nue']);
    });

    it('まだの扇は白いままで、名前も絵も伏せる。選ぶと、ばあさまの手がかりだけを出す', () => {
      renderGame();

      openByobu();

      expect(document.querySelectorAll('[data-fan][data-seen="false"]')).toHaveLength(12);
      expect(document.querySelectorAll('[data-fan] img')).toHaveLength(0);
      fireEvent.click(screen.getByRole('button', { name: '一番目の扇、白いまま' }));
      expect(screen.getByTestId('fan-detail')).toHaveTextContent(`まだ見ていない。ばあさまに聞いた。${FAN_HINTS.oni.text}`);
      expect(within(screen.getByTestId('fan-detail')).queryByRole('img')).not.toBeInTheDocument();
      expect(screen.getByTestId('byobu')).not.toHaveTextContent('鬼');
    });

    it('覚えた形の扇には絵が入り、選ぶと、大きな絵と図鑑文を読める', () => {
      localStorage.setItem(RECORD_KEY, JSON.stringify({ seen: ['oni', 'nue'], highScore: 1230 }));
      renderGame();
      openByobu();

      expect(fanOf('nue')).toHaveAttribute('data-seen', 'true');
      expect(fanOf('nue').querySelector('img')).toHaveAttribute('loading', 'lazy');
      fireEvent.click(screen.getByRole('button', { name: '一番目の扇、鬼' }));

      expect(screen.getByRole('button', { name: '一番目の扇、鬼' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByTestId('fan-detail')).toHaveTextContent(ZUKAN_NOTES.oni);
      expect(within(screen.getByTestId('fan-detail')).getByRole('img')).toHaveAccessibleName(/角のあるうしろ姿/u);
      expect(screen.getByTestId('seen-count')).toHaveTextContent('2');
      expect(screen.getByTestId('high-score')).toHaveTextContent('1230');
      expect(screen.getByTestId('byobu')).toHaveTextContent('形は覚えた。名は、知らない。');
    });

    it('今夜見覚えた形は、すぐ扇に入り、開いたときに選ばれている', () => {
      renderGame();
      playSequence('↓→・↑');

      openByobu();

      expect(fanOf('kasa')).toHaveAttribute('data-added', 'true');
      expect(screen.getByTestId('fan-detail')).toHaveAttribute('data-yokai', 'kasa');
    });

    it('絵所の場面は、数の届いたぶんだけ読める。まだの場面は、あと何扇かを出す', () => {
      localStorage.setItem(RECORD_KEY, JSON.stringify({ seen: ['oni', 'hi', 'kasa', 'biwa'], highScore: 0 }));
      renderGame();
      openByobu();

      expect([...document.querySelectorAll('[data-edokoro]')].map((button) => button.textContent)).toEqual([
        '三扇 ちがう',
        '六扇 あと2扇',
        '九扇 あと5扇',
        '十二扇 あと8扇',
      ]);
      expect(screen.getByRole('button', { name: '六扇 あと2扇' })).toBeDisabled();

      fireEvent.click(screen.getByRole('button', { name: '三扇 ちがう' }));
      expect(sceneText()).toBe(EDOKORO_SCENES[0].text);

      fireEvent.click(screen.getByRole('button', { name: '屏風へもどる' }));
      expect(screen.getByTestId('byobu')).toBeInTheDocument();
    });
  });

  describe('屏風と記録の保存', () => {
    it('何も見覚えていないうちは、保存しない', () => {
      renderGame();

      playSequence('↓→');

      expect(storedRecord()).toBeNull();
    });

    it('見覚えたその手で、覚えた形を保存する（最高点はまだ 0）', () => {
      renderGame();

      playSequence('↓→・↑');

      expect(storedRecord()).toEqual({ seen: ['kasa'], highScore: 0 });
    });

    it('そのあと見つかっても、覚えた形は残り、そのときの得点が最高点になる', () => {
      renderGame();

      // 傘を見覚えたあと、鬼の前へ戻って見つかる
      playSequence('↓→・↑←←←');

      expect(status()).toHaveTextContent('見つかった。');
      expect(storedRecord()).toEqual({ seen: ['kasa'], highScore: Number(score().textContent), bestNight: { memorized: 1 } });
    });

    it('夜明けまで生き延びると、得点が最高点になる', () => {
      renderGame();

      playSequence('↓→・↑→→↓↑↑←←↓');

      expect(storedRecord()).toEqual({ seen: ['kasa', 'me', 'kitsune'], highScore: 410, bestNight: { memorized: 3 } });
    });

    it('最高点より低い夜では、最高点を下げない', () => {
      localStorage.setItem(RECORD_KEY, JSON.stringify({ seen: [], highScore: 9999 }));
      renderGame();

      playSequence('↓→・↑→→↓↑↑←←↓');

      expect(storedRecord()).toEqual({ seen: ['kasa', 'me', 'kitsune'], highScore: 9999, bestNight: { memorized: 3 } });
    });

    it('一夜の自己最高には、最善点を数え終わったあと、その夜に届く数を足す。やり直した夜は足さない', () => {
      const hours: ReadonlyArray<HourScore> = [{ hour: 'boar', score: 410, memorized: 4 }];
      renderGame({ bestScore: bestOf(410, hours) });

      playSequence('↓→・↑←←←');
      expect(storedRecord()).toMatchObject({ bestNight: { memorized: 1, reach: 4 } });

      fireEvent.click(screen.getByRole('button', { name: 'この刻からもう一度' }));
      playSequence('↓→・↑→→↓↑↑←←↓');
      expect(status()).toHaveTextContent('夜明けまで生き延びた。');
      expect(storedRecord()).toEqual({ seen: ['kasa', 'me', 'kitsune'], highScore: 100, bestNight: { memorized: 1, reach: 4 } });
    });

    it('刻の変わり目では、まだ最高点を更新しない', () => {
      renderGame({ boards: [FIXED_BOAR_HOUR, { ...FIXED_BOAR_HOUR, hour: 'rat' }] });

      playSequence('↓→・↑→→↓↑↑←←↓');

      expect(storedRecord()).toEqual({ seen: ['kasa', 'me', 'kitsune'], highScore: 0 });
    });
  });
});

describe('AkatsukiGame（得点の理由・見つかった理由・刻ごとの差）', () => {
  // 固定の盤面を 410 点で生き延びる入力列。4手目に傘、5手目に目、6手目に狐を続けて見覚える
  const CLEAR_FIXED = '↓→・↑→→↓↑↑←←↓';
  const TWO_HOURS: ReadonlyArray<HourBoard> = [FIXED_BOAR_HOUR, { ...FIXED_BOAR_HOUR, hour: 'rat' }];
  const gainLabel = (): HTMLElement | null => screen.queryByTestId('score-gain');
  const gainPoints = (): number =>
    [...document.querySelectorAll<HTMLElement>('[data-points]')].reduce((total, { dataset }) => total + Number(dataset.points), 0);
  const streak = (): HTMLElement | null => screen.queryByTestId('streak');

  beforeEach(() => {
    localStorage.clear();
  });

  describe('得点の理由', () => {
    it('見覚えた手で「新しい形 +100」を盤面に出し、見覚えのない次の手で消す', () => {
      renderGame();
      playSequence('↓→・');
      expect(gainLabel()).not.toBeInTheDocument();

      playSequence('↑');
      expect(gainLabel()).toHaveTextContent('新しい形 +100');
      expect(screen.getByRole('group', { name: '辻の盤面' })).toContainElement(gainLabel());

      playSequence('↓');
      expect(gainLabel()).not.toBeInTheDocument();
    });

    it('続けて見覚えると、連続の点も分けて出す', () => {
      renderGame();

      playSequence('↓→・↑→→');

      expect(gainLabel()).toHaveTextContent('新しい形 +100');
      expect(gainLabel()).toHaveTextContent('3手つづけて +30');
    });

    it('どの手でも、出した点の合計が、増えた得点と一致する（刻を生き延びた点を含む）', () => {
      renderGame();

      const turns = [...CLEAR_FIXED].map((symbol) => {
        const before = Number(score().textContent);
        playSequence(symbol);
        return { shown: gainPoints(), gained: Number(score().textContent) - before };
      });

      expect(turns.map(({ shown }) => shown)).toEqual(turns.map(({ gained }) => gained));
      expect(turns.reduce((total, { gained }) => total + gained, 0)).toBe(410);
      expect(gainLabel()).toHaveTextContent('生き延びた +50');
    });

    it('次の刻へ進むと消える', () => {
      renderGame({ boards: TWO_HOURS });
      playSequence(CLEAR_FIXED);

      goToNextHour('子');

      expect(gainLabel()).not.toBeInTheDocument();
    });

    it('妖怪の危険範囲を見ているあいだは引っこめて、範囲を隠さない', () => {
      renderGame();
      playSequence('↓→・↑');

      fireEvent.mouseEnter(pieceOf('oni'));
      expect(gainLabel()).not.toBeInTheDocument();

      fireEvent.mouseLeave(pieceOf('oni'));
      expect(gainLabel()).toBeInTheDocument();
    });

    it('連続の回数は、2手目から得点の横に出し、途切れると消す', () => {
      renderGame();
      playSequence('↓→・↑');
      expect(streak()).not.toBeInTheDocument();

      playSequence('→');
      expect(streak()).toHaveTextContent('2手つづけて');

      playSequence('→');
      expect(streak()).toHaveTextContent('3手つづけて');

      playSequence('↓');
      expect(streak()).not.toBeInTheDocument();
    });

    it('連続の途中で見つかったら、回数を残さない', () => {
      renderGame();
      playSequence('↓→・↑→→');

      // 襟の守りが身代わりになって切れる
      playSequence('↑');

      expect(screen.getByTestId('guarded')).toBeInTheDocument();
      expect(streak()).not.toBeInTheDocument();
    });

    it('盤の下の説明は、隣で手を終えると100点になることから始まる', () => {
      renderGame();

      expect(screen.getByText(/^妖怪の上下左右の隣で手を終えると、形を見覚えて100点。/u)).toBeInTheDocument();
    });
  });

  describe('見つかった理由', () => {
    const foundKeys = (): ReadonlyArray<string> => keysOf('[data-danger="found"]');

    it('見つかったら、見つけた妖怪の危険範囲だけを盤面に残し、自分のマスがその中に入って見える', () => {
      renderGame();
      playSequence('・・');
      expect(foundKeys()).toEqual([]);

      playSequence('・');

      // 3手目の鬼は (3,2)。周囲8マスと自分のマス
      expect(yokaiPosition('oni')).toBe('3,2');
      expect(foundKeys()).toEqual(['2,1', '2,2', '2,3', '3,1', '3,2', '3,3', '4,1', '4,2', '4,3']);
      expect(playerPosition()).toBe('3,3');
      expect(nextDangerKeys()).toEqual([]);
      expect(cellAt(3, 3)).toHaveTextContent('×');
      expect(cellAt(3, 3)).toHaveAccessibleName(expect.stringContaining('見つけた妖怪の危険範囲'));
    });

    it('「もう一度」で消える', () => {
      renderGame();
      playSequence('・・・');

      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));

      expect(foundKeys()).toEqual([]);
    });
  });

  describe('刻ごとの差', () => {
    const BEST = bestOf(1000, [
      { hour: 'boar', score: 420, memorized: 3 },
      { hour: 'rat', score: 580, memorized: 2 },
    ]);
    const rowText = (hour: string): ReadonlyArray<string | null> =>
      [...document.querySelectorAll(`[data-hour-score="${hour}"] td`)].map((cell) => cell.textContent);
    const widestRows = (): ReadonlyArray<string | undefined> =>
      [...document.querySelectorAll<HTMLElement>('[data-widest="true"]')].map((row) => row.dataset.hourScore);

    it('夜が終わるまでは出さない', () => {
      renderGame({ boards: TWO_HOURS, bestScore: BEST });

      playSequence(CLEAR_FIXED);

      expect(screen.queryByTestId('hour-scores')).not.toBeInTheDocument();
    });

    it('夜が終わると、刻ごとの得点と見覚えの数を並べ、差がいちばん大きい刻に印を付ける', () => {
      renderGame({ boards: TWO_HOURS, bestScore: BEST });
      playSequence(CLEAR_FIXED);
      goToNextHour('子');

      playSequence('↓↓↓・・・・・・・・・');

      expect(rowText('boar')).toEqual(['410', '420']);
      expect(rowText('rat')).toEqual(['50', '580']);
      expect(widestRows()).toEqual(['rat']);
      expect([...document.querySelectorAll('[data-memorized-count] td')].map((cell) => cell.textContent)).toEqual(['3／12', '5／12']);
      expect(screen.getByTestId('hour-scores')).toHaveTextContent('一つの例');
    });

    it('始めていない刻は「―」とし、印の相手にしない', () => {
      renderGame({ boards: TWO_HOURS, bestScore: BEST });

      playSequence('・・・');

      expect(rowText('boar')).toEqual(['0', '420']);
      expect(rowText('rat')).toEqual(['―', '580']);
      expect(widestRows()).toEqual(['boar']);
    });

    it('最善に届いていれば、印を付けない', () => {
      renderGame({ bestScore: bestOf(410, [{ hour: 'boar', score: 410, memorized: 3 }]) });

      playSequence(CLEAR_FIXED);

      expect(widestRows()).toEqual([]);
    });
  });
});

describe('AkatsukiGame（刻の場面・絵所の場面・この刻からもう一度）', () => {
  // 固定の盤面を 410 点で生き延びる入力列。4手目に傘、5手目に目、6手目に狐を続けて見覚える
  const CLEAR_FIXED = '↓→・↑→→↓↑↑←←↓';
  const TWO_HOURS: ReadonlyArray<HourBoard> = [FIXED_BOAR_HOUR, { ...FIXED_BOAR_HOUR, hour: 'rat' }];
  const clickButton = (name: string): boolean => fireEvent.click(screen.getByRole('button', { name }));
  const saveSeen = (...seen: ReadonlyArray<string>): void => localStorage.setItem(RECORD_KEY, JSON.stringify({ seen, highScore: 0 }));
  const gameStatus = (): string | null | undefined => document.querySelector('[data-status]')?.getAttribute('data-status');

  beforeEach(() => localStorage.clear());

  describe('刻の場面', () => {
    const openRatScene = (): void => {
      renderGame({ boards: TWO_HOURS });
      playSequence(CLEAR_FIXED);
      clickButton('子の刻へ');
    };

    it('次の刻へ進むと、盤面の前に、絵と2〜3文を出す', () => {
      openRatScene();

      expect(sceneId()).toBe('hour-rat');
      expect(sceneText()).toBe(HOUR_SCENES.rat.text);
      expect(screen.getByRole('img')).toHaveAccessibleName(/格子戸/u);
      expect(screen.queryByRole('group', { name: '辻の盤面' })).not.toBeInTheDocument();
    });

    it('絵を押しても、すぐ盤面に入る', () => {
      openRatScene();

      fireEvent.click(screen.getByRole('img'));

      expect(sceneId()).toBeUndefined();
      expect(status()).toHaveTextContent('残り 12 手');
    });

    it.each(['ArrowDown', 's', 'Enter', ' ', 'Escape'])('「%s」キーで飛ばせて、そのキーは盤面の1手にならない', (key) => {
      openRatScene();

      pressKey(key);

      expect(sceneId()).toBeUndefined();
      expect(playerPosition()).toBe('3,3');
      expect(status()).toHaveTextContent('残り 12 手');
    });

    it('飛ばしたキーを押しっぱなしにしても、1手にならない。押し直せば動く', () => {
      openRatScene();
      pressKey('ArrowDown');

      fireEvent.keyDown(window, { key: 'ArrowDown', repeat: true });
      expect(playerPosition()).toBe('3,3');

      pressKey('ArrowDown');
      expect(playerPosition()).toBe('3,4');
      fireEvent.keyDown(window, { key: 'ArrowDown', repeat: true });
      expect(playerPosition()).toBe('3,5');
    });

    it('押しっぱなしのキーや、関わりのないキーでは、場面が消えない', () => {
      openRatScene();

      fireEvent.keyDown(window, { key: 'ArrowDown', repeat: true });
      pressKey('x');
      fireEvent.keyDown(window, { key: 's', ctrlKey: true });

      expect(sceneId()).toBe('hour-rat');
    });
  });

  describe('この刻からもう一度', () => {
    const retryButton = (): HTMLElement | null => screen.queryByRole('button', { name: 'この刻からもう一度' });
    const caughtInRat = (): void => {
      renderGame({ boards: TWO_HOURS });
      playSequence(CLEAR_FIXED);
      goToNextHour('子');
      playSequence('↓→・↑←←←');
      expect(status()).toHaveTextContent('見つかった。');
    };

    it('遊んでいる途中と、夜明けのあとには出さない', () => {
      renderGame();
      expect(retryButton()).not.toBeInTheDocument();

      playSequence(CLEAR_FIXED);

      expect(gameStatus()).toBe('survived');
      expect(retryButton()).not.toBeInTheDocument();
    });

    it('見つかると出て、記録に残らないことを添える。1回押すだけで、その刻の始めに戻る', () => {
      caughtInRat();
      expect(screen.getByTestId('retry-note')).toHaveTextContent('やり直した夜は、暦と最高の記録に残らない。覚えた形は、屏風に残る。');

      clickButton('この刻からもう一度');

      expect(gameStatus()).toBe('playing');
      expect(screen.getByTestId('hour')).toHaveTextContent('子の刻');
      expect(status()).toHaveTextContent('残り 12 手');
      expect(score()).toHaveTextContent('410');
      expect(screen.getByTestId('collar')).toHaveTextContent('1');
      expect(screen.getByTestId('song')).toHaveTextContent('1');
      expect(playerPosition()).toBe('3,3');
      expect(document.querySelectorAll('[data-danger="found"]')).toHaveLength(0);
      // やり直しているあいだも、記録に残らないことが分かる
      expect(screen.getByTestId('retry-note')).toBeInTheDocument();
    });

    it('やり直した夜は、何度やり直して夜明けまで行っても、最高点が変わらない。「もう一度」からの夜は残る', () => {
      caughtInRat();
      const highScore = (): number => JSON.parse(localStorage.getItem(RECORD_KEY) ?? '{}').highScore;
      const firstScore = highScore();
      clickButton('この刻からもう一度');
      playSequence('・・・');
      clickButton('この刻からもう一度');

      playSequence(CLEAR_FIXED);

      expect(gameStatus()).toBe('survived');
      expect(Number(score().textContent)).toBeGreaterThan(firstScore);
      expect(highScore()).toBe(firstScore);

      clickButton('もう一度');
      pressKey('Escape');
      expect(screen.queryByTestId('retry-note')).not.toBeInTheDocument();
      playSequence(CLEAR_FIXED);
      goToNextHour('子');
      playSequence(CLEAR_FIXED);
      expect(highScore()).toBe(Number(score().textContent));
    });

    it('判定用のログでは、別の回として、やり直した刻が残る', () => {
      caughtInRat();
      clickButton('この刻からもう一度');
      playSequence('↓');

      expect(storedLogs()).toHaveLength(2);
      expect(storedLogs()[0]).not.toHaveProperty('retriedFrom');
      expect(storedLogs()[1]).toMatchObject({ retriedFrom: 'rat', status: 'playing', turns: [{ hour: 'rat', step: 1 }] });
    });
  });

  describe('夜が終わった画面の屏風', () => {
    it('屏風の数と、今夜増えた扇を出し、押すと屏風が開く', () => {
      saveSeen('oni', 'kasa');
      renderGame();
      expect(screen.queryByTestId('night-byobu')).not.toBeInTheDocument();

      playSequence(CLEAR_FIXED);

      expect(screen.getByTestId('night-byobu')).toHaveTextContent('屏風 4／12');
      expect(screen.getByTestId('added-fans')).toHaveTextContent('今夜増えた扇 目 狐');
      expect(document.querySelectorAll('[data-testid="night-byobu"] [data-added]')).toHaveLength(2);

      fireEvent.click(screen.getByTestId('night-byobu'));
      expect(screen.getByTestId('byobu')).toBeInTheDocument();
    });

    it('この刻からやり直しても、今夜増えた扇は、亥の刻から数える。「もう一度」で数え直す', () => {
      renderGame({ boards: TWO_HOURS });
      playSequence(CLEAR_FIXED);
      goToNextHour('子');
      playSequence('・・・');
      clickButton('この刻からもう一度');
      playSequence('・・・');
      expect(screen.getByTestId('added-fans')).toHaveTextContent('傘 目 狐');

      clickButton('もう一度');
      pressKey('Escape');
      playSequence('・・・');
      expect(screen.queryByTestId('added-fans')).not.toBeInTheDocument();
    });
  });

  describe('絵所の場面', () => {
    it('屏風が三扇に届いた夜は、結果を見たあと「もう一度」を押したときに出て、読むと次の夜が始まる', () => {
      renderGame();
      playSequence(CLEAR_FIXED);
      // 結果（結末と盤面）は、場面に隠されない
      expect(screen.getByTestId('ending')).toBeInTheDocument();
      expect(sceneId()).toBeUndefined();

      clickButton('もう一度');
      expect(sceneId()).toBe('edokoro-3');
      expect(sceneText()).toBe(EDOKORO_SCENES[0].text);

      pressKey('ArrowDown');
      expect(sceneId()).toBeUndefined();
      expect(status()).toHaveTextContent('残り 12 手');
      expect(playerPosition()).toBe('3,3');
      expect(localStorage.getItem(EDOKORO_KEY)).toBe('{"told":3}');

      // 1度読んだら、次の夜には出さない
      playSequence('・・・');
      clickButton('もう一度');
      expect(sceneId()).toBeUndefined();
    });

    it('「絵所へ」で、結果の画面のまま先に読める', () => {
      renderGame();
      playSequence(CLEAR_FIXED);

      clickButton('絵所へ');
      clickButton('次へ');

      expect(gameStatus()).toBe('survived');
      expect(screen.getByTestId('ending')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: '絵所へ' })).not.toBeInTheDocument();
    });

    it('「別の盤面」の前にも出す。「この刻からもう一度」では、夜がまだ続くので出さない', () => {
      const onNextBoard = jest.fn();
      renderGame({ onNextBoard });
      playSequence('↓→・↑→→↑←←');
      expect(status()).toHaveTextContent('見つかった。');

      clickButton('この刻からもう一度');
      expect(sceneId()).toBeUndefined();
      playSequence('・・・');
      clickButton('別の盤面');
      expect(sceneId()).toBe('edokoro-3');
      expect(onNextBoard).not.toHaveBeenCalled();

      clickButton('次へ');
      expect(onNextBoard).toHaveBeenCalledTimes(1);
    });

    it('一夜で2つの数に届いたら、順に出す。「飛ばす」なら、まとめて済ませる', () => {
      localStorage.setItem(EDOKORO_KEY, '{"told":0}');
      saveSeen('oni', 'hi', 'biwa', 'wa');
      renderGame();
      playSequence(CLEAR_FIXED);

      clickButton('もう一度');
      expect(sceneId()).toBe('edokoro-3');
      clickButton('飛ばす');

      expect(sceneId()).toBeUndefined();
      expect(localStorage.getItem(EDOKORO_KEY)).toBe('{"told":6}');
    });

    it('印の無い今までの保存データで、もう数を超えている人には、まとめて出さない。屏風から読める', () => {
      saveSeen('oni', 'hi', 'kasa', 'biwa', 'wa', 'me', 'kitsune');
      renderGame();
      playSequence('・・・');

      expect(screen.queryByRole('button', { name: '絵所へ' })).not.toBeInTheDocument();
      clickButton('もう一度');
      expect(sceneId()).toBeUndefined();

      clickButton('屏風');
      clickButton('六扇 ほころび');
      expect(sceneText()).toBe(EDOKORO_SCENES[1].text);
    });

    it('夜の途中で閉じても、届いていた場面は、次に開いた夜の終わりに出る', () => {
      const view = render(<AkatsukiGame boards={[FIXED_BOAR_HOUR]} bestScore={bestOf(410)} seed={1} repository={playLogStorage} records={recordStorage} edokoro={edokoroStorage} showDevLog={false} />);
      playSequence('↓→・↑→→');
      view.unmount();

      renderGame();
      playSequence('・・・');

      expect(screen.getByRole('button', { name: '絵所へ' })).toBeInTheDocument();
    });
  });
});

describe('AkatsukiGame（覚えた瞬間の墨絵・駒の動き・手がかり）', () => {
  const CLEAR_FIXED = '↓→・↑→→↓↑↑←←↓';
  const ALL_FANS = ['oni', 'hi', 'kasa', 'biwa', 'wa', 'me', 'kubi', 'kitsune', 'neko', 'okami', 'ten', 'nue'];
  const inkOf = (yokai: string): HTMLElement | null => pieceOf(yokai).querySelector('img');
  const player = (): HTMLElement => {
    const piece = document.querySelector<HTMLElement>('[data-piece="player"]');
    if (!piece) throw new Error('童が見つからない');
    return piece;
  };
  const save = (record: object): void => localStorage.setItem(RECORD_KEY, JSON.stringify(record));

  beforeEach(() => {
    localStorage.clear();
  });

  it('新しい形を見覚えた手で札が墨絵に変わり、漢字も残る。次の手からも、今夜のあいだ墨絵のまま', () => {
    renderGame();

    playSequence('↓→・');
    expect(inkOf('kasa')).not.toBeInTheDocument();
    playSequence('↑');
    expect(inkOf('kasa')).toBeInTheDocument();
    expect(pieceOf('kasa')).toHaveTextContent('傘');
    expect(inkOf('oni')).not.toBeInTheDocument();
    playSequence('→');
    expect(inkOf('kasa')).toBeInTheDocument();
  });

  it('前の夜に覚えた形でも、今夜まだ見覚えていなければ、札は漢字のまま', () => {
    save({ seen: ['oni', 'kasa'], highScore: 0 });
    renderGame();

    expect(inkOf('oni')).not.toBeInTheDocument();
  });

  it('盤面の上に十二の白い扇が並び、見覚えた手で、その扇にだけ絵が入る', () => {
    renderGame();
    const fans = (): ReadonlyArray<string | undefined> => [...document.querySelectorAll<HTMLElement>('[data-tonight-fan]')].map(({ dataset }) => dataset.tonightFan);
    expect(fans()).toEqual(Array(12).fill('white'));

    playSequence('↓→・↑');

    expect(fans().map((fan, index) => (fan === 'ink' ? ALL_FANS[index] : undefined)).filter(Boolean)).toEqual(['kasa']);
  });

  it('動いた駒には滑ってくる元のマスが付き、その場で休んだ童には付かない', () => {
    renderGame();
    expect(player()).not.toHaveAttribute('data-slide-from');

    playSequence('↓');
    expect(player()).toHaveAttribute('data-slide-from', '3,3');
    expect(pieceOf('oni')).toHaveAttribute('data-slide-from', '6,2');

    playSequence('・');
    expect(player()).not.toHaveAttribute('data-slide-from');
  });

  it('滑っているあいだも、続けて打ったキーがすべて1手になる', () => {
    renderGame();

    // 1回の描画も待たずに、まとめて打つ
    act(() => {
      ['ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowRight'].forEach((key) => window.dispatchEvent(new KeyboardEvent('keydown', { key })));
    });

    expect(playerPosition()).toBe('6,5');
    expect(status()).toHaveTextContent('残り 7 手');
  });

  it('続けてスワイプしても、すべて1手になる', () => {
    renderGame();
    const swipe = (dx: number, dy: number): void => {
      const grid = screen.getByRole('group', { name: '辻の盤面' });
      fireEvent.touchStart(grid, { touches: [{ clientX: 100, clientY: 100 }] });
      fireEvent.touchEnd(grid, { touches: [], changedTouches: [{ clientX: 100 + dx, clientY: 100 + dy }] });
    };

    swipe(0, 40);
    swipe(40, 0);
    swipe(40, 0);
    swipe(0, 40);

    expect(playerPosition()).toBe('5,5');
    expect(status()).toHaveTextContent('残り 8 手');
  });

  it('危険のすぐ隣で無事に終えた手でだけ、童の縁を光らせる', () => {
    renderGame();
    expect(player()).not.toHaveAttribute('data-close-call');

    playSequence('↓→・↑');
    expect(player()).toHaveAttribute('data-close-call', 'true');

    playSequence('←');
    expect(screen.getByTestId('guarded')).toBeInTheDocument();
    expect(player()).not.toHaveAttribute('data-close-call');
  });

  it('初めての夜の案内は、鬼だけなら待つ、寄れるものが出たらその隣へ、1体覚えたら数手だけ3手先の見方、と替わる', () => {
    renderGame();
    const guide = (): HTMLElement | null => screen.queryByTestId('first-night-guide');
    expect(guide()).toHaveTextContent('鬼は、歌がないと寄れない。やり過ごして、うしろを待つ');

    playSequence('↓→');
    expect(guide()).toHaveTextContent('「傘」の隣で手を終えると、形を覚える');

    playSequence('・↑');
    expect(guide()).toHaveAttribute('data-guide', 'look-ahead');
    // マウスとタッチの文は、CSS がどちらか一方だけを出す
    expect(guide()?.textContent).toBe('札にマウスを乗せると、3手先まで見える札を長押しすると、3手先まで見える');
    expect(styleText()).toMatch(/@media \(hover:\s?hover\) and \(pointer:\s?fine\)/u);

    playSequence('→→');
    expect(guide()).toHaveAttribute('data-guide', 'look-ahead');
    playSequence('↓');
    expect(guide()).not.toBeInTheDocument();
  });

  it('最初の1体を覚えた手でも、案内は1行だけ（記録を残すまでの一瞬に2行並ぶと、盤面が下へ動く）', () => {
    renderGame();
    playSequence('↓→・');
    // 記録は描画の後に残すので、残す瞬間の画面を見れば、途中の表示が分かる
    const counts: number[] = [];
    const write = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      counts.push(screen.queryAllByTestId('first-night-guide').length);
    });

    playSequence('↑');
    write.mockRestore();

    expect(counts.length).toBeGreaterThan(0);
    expect(Math.max(...counts)).toBe(1);
  });

  it('1体でも覚えた人には、案内を出さない', () => {
    save({ seen: ['kasa'], highScore: 0 });
    renderGame();

    expect(screen.queryByTestId('first-night-guide')).not.toBeInTheDocument();
  });

  it('夜の終わりに、白い扇から1つだけ、次の夜の当てを手がかりと一緒に出す', () => {
    renderGame();
    expect(screen.queryByTestId('next-aim')).not.toBeInTheDocument();

    playSequence(CLEAR_FIXED);

    const aim = screen.getByTestId('next-aim');
    expect(aim).toHaveAttribute('data-aim', 'wa');
    expect(aim).toHaveTextContent(`次の夜の当て ― 五番目の扇（白いまま）${FAN_HINTS.wa.text}`);
  });

  it('屏風がそろっている人には、一夜で十二扇の目標と、自己最高を出す', () => {
    save({ seen: ALL_FANS, highScore: 1530, bestNight: { memorized: 9, reach: 11 } });
    renderGame();

    fireEvent.click(screen.getByRole('button', { name: '屏風' }));
    expect(screen.getByTestId('best-night')).toHaveTextContent('次は、一夜で十二扇。一夜の自己最高 9／11（／の右は、その夜に届く数）');
    fireEvent.click(screen.getByRole('button', { name: 'もどる' }));
    playSequence('・・・');
    expect(screen.getByTestId('next-aim')).toHaveTextContent('次の夜の当て次は、一夜で十二扇。一夜の自己最高 9／11');
  });

  it('自己最高の無い前の版の保存で、十二扇がそろっていれば、目標だけを出す', () => {
    save({ seen: ALL_FANS, highScore: 1530 });
    renderGame();

    fireEvent.click(screen.getByRole('button', { name: '屏風' }));

    expect(screen.getByTestId('seen-count')).toHaveTextContent('12');
    expect(screen.getByTestId('high-score')).toHaveTextContent('1530');
    expect(screen.getByTestId('best-night')).toHaveTextContent(/^次は、一夜で十二扇。$/u);
  });

  it('一夜で十二扇をそろえたら、目標の代わりに、そろえたことを出す', () => {
    save({ seen: ALL_FANS, highScore: 2600, bestNight: { memorized: 12, reach: 12 } });
    renderGame();

    fireEvent.click(screen.getByRole('button', { name: '屏風' }));

    expect(screen.getByTestId('best-night')).toHaveTextContent('一夜で十二扇を、そろえた。一夜の自己最高 12／12');
  });

  describe('見覚えた手の大きな墨絵', () => {
    const blooms = (): ReadonlyArray<HTMLElement> => [...document.querySelectorAll<HTMLElement>('[data-ink-bloom]')];
    const bloomed = (): ReadonlyArray<string | undefined> => blooms().map(({ dataset }) => dataset.inkBloom);

    it('新しい形を見覚えた手で出て、次の手ですぐに消える。続けて新しい形なら、その形に入れ替わる', () => {
      renderGame();
      playSequence('↓→・');
      expect(bloomed()).toEqual([]);

      playSequence('↑');
      expect(bloomed()).toEqual(['kasa']);
      playSequence('→');
      expect(bloomed()).toEqual(['me']);
      playSequence('→');
      expect(bloomed()).toEqual(['kitsune']);
      playSequence('↓');
      expect(bloomed()).toEqual([]);
    });

    it('2回目以降の見覚えでは出さない', () => {
      renderGame({ boards: [FIXED_BOAR_HOUR, { ...FIXED_BOAR_HOUR, hour: 'rat' }] });
      // 亥の刻で見覚えた傘を、子の刻でもう1度見覚える
      playSequence(CLEAR_FIXED);
      goToNextHour('子');
      playSequence('↓→・↑');
      const kinds = [...document.querySelectorAll<HTMLElement>('[data-gain]')].map(({ dataset }) => dataset.gain);

      expect(kinds).toContain('known');
      expect(kinds).not.toContain('new');
      expect(bloomed()).toEqual([]);
    });

    it('1手で2体を見覚えたら、2体を同時に、横に並べて出す', () => {
      renderGame();
      playSequence('↓→→↑↑・');

      expect(blooms()).toHaveLength(2);
      const [first, second] = blooms().map(({ style }) => style);
      expect(first.top).toBe(second.top);
      expect(first.left).not.toBe(second.left);
    });

    it('飾りなので読み上げず、指やマウスを素通しし、動きを減らす設定では出さない', () => {
      renderGame();
      playSequence('↓→・↑');
      const [bloom] = blooms();

      expect(bloom).toHaveAttribute('aria-hidden', 'true');
      expect(bloom.querySelector('img')).toHaveAttribute('alt', '');
      expect(getComputedStyle(bloom).pointerEvents).toBe('none');
      const rules = styleText().replace(/\s+/gu, '');
      expect(bloom.classList.value.split(' ').some((name) => rules.includes(`.${name}{display:none;}`))).toBe(true);
    });

    it('出し終わったら外し、屏風を開いて戻っても、もう1度は出さない', () => {
      renderGame();
      playSequence('↓→・↑');
      const openAndClose = (): void => {
        fireEvent.click(screen.getByRole('button', { name: '屏風' }));
        fireEvent.click(screen.getByRole('button', { name: 'もどる' }));
      };

      openAndClose();
      expect(bloomed()).toEqual([]);

      playSequence('→');
      const picture = blooms()[0].querySelector('img');
      if (picture) fireEvent.animationEnd(picture);
      expect(bloomed()).toEqual([]);
    });

    it('妖怪の危険範囲を見ているあいだは、隠す', () => {
      renderGame();
      playSequence('↓→・↑');

      fireEvent.pointerEnter(pieceOf('oni'), { pointerType: 'mouse' });
      fireEvent.mouseEnter(pieceOf('oni'));

      expect(rangeKeys('oni').length).toBeGreaterThan(0);
      expect(getComputedStyle(blooms()[0]).visibility).toBe('hidden');
    });
  });
});
