import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import HyakkiAkatsukiPage from './HyakkiAkatsukiPage';
import { INTRO } from '../domain/story';
import { PLAY_LOG_KEY } from '../infrastructure/play-log-storage';
import { RECORD_KEY } from '../infrastructure/record-storage';

const positionOf = (selector: string): string | undefined => {
  const cell = document.querySelector(selector)?.closest<HTMLElement>('[data-x]');
  return cell ? `${cell.dataset.x},${cell.dataset.y}` : undefined;
};

const oniPosition = (): string | undefined => positionOf('[data-piece="yokai"][data-yokai="oni"]');
const seedLabel = (): HTMLElement => screen.getByTestId('seed');

const SYMBOL_KEYS: Readonly<Record<string, string>> = { '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight' };

const playSequence = (sequence: string): void =>
  [...sequence].forEach((symbol) =>
    symbol === '・'
      ? fireEvent.click(screen.getByRole('button', { name: 'どっこいしょ' }))
      : fireEvent.keyDown(window, { key: SYMBOL_KEYS[symbol] })
  );

const leaveIntro = (): boolean => fireEvent.click(screen.getByRole('button', { name: '辻へ出る' }));

/** ページを開く。導入は、確かめるテストのほかでは飛ばす */
const openWith = (search: string, options: { readonly keepIntro?: boolean } = {}): void => {
  window.history.replaceState({}, '', `/hyakki-akatsuki${search}`);
  render(<HyakkiAkatsukiPage />);
  if (!options.keepIntro) leaveIntro();
};

describe('HyakkiAkatsukiPage（シードから作った盤面で遊ぶ）', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('題名を見出しとして表示する', () => {
    openWith('?seed=20261225');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('百鬼うつし・暁 ― 辻をやり過ごす');
  });

  describe('導入', () => {
    it('開いたときは、導入の文章と「辻へ出る」だけを出し、盤面はまだ出さない', () => {
      openWith('?seed=20261225', { keepIntro: true });

      expect(screen.getByTestId('intro')).toHaveTextContent(INTRO);
      expect(screen.getByTestId('intro')).toHaveTextContent('「見たものは、形を覚えて帰れ」。亥の刻。美福門の前。');
      expect(document.querySelector('[data-x]')).not.toBeInTheDocument();
    });

    it('「辻へ出る」で導入を閉じて、亥の刻の盤面に入る', () => {
      openWith('?seed=20261225', { keepIntro: true });

      leaveIntro();

      expect(screen.queryByTestId('intro')).not.toBeInTheDocument();
      expect(screen.getByTestId('hour')).toHaveTextContent('亥の刻。美福門の前。');
      expect(document.querySelectorAll('[data-x]')).toHaveLength(49);
    });

    it('「別の盤面」や「もう一度」では、導入をもう一度出さない', () => {
      openWith('?seed=20261225');

      fireEvent.click(screen.getByRole('button', { name: '別の盤面' }));
      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));

      expect(screen.queryByTestId('intro')).not.toBeInTheDocument();
    });
  });

  describe('図鑑と記録の保存', () => {
    it('見覚えた形を localStorage の hyakki-akatsuki:v1 に残し、開き直しても図鑑で読める', () => {
      openWith('?seed=20261225');
      playSequence('↓↓→↑');
      expect(JSON.parse(localStorage.getItem(RECORD_KEY) ?? '{}')).toEqual({ seen: ['kasa'], highScore: 0 });

      cleanup();
      openWith('?seed=7');
      fireEvent.click(screen.getByRole('button', { name: '図鑑' }));

      expect(document.querySelector('[data-zukan="kasa"]')).toHaveTextContent('足の数は覚えていない。');
      expect(screen.getByTestId('seen-count')).toHaveTextContent('1');
    });

    it('保存してあった値が壊れていたら、捨てて初期状態から始める', () => {
      localStorage.setItem(RECORD_KEY, '{"seen":"こわれた"}');

      openWith('?seed=20261225');
      fireEvent.click(screen.getByRole('button', { name: '図鑑' }));

      expect(screen.getByTestId('seen-count')).toHaveTextContent('0');
      expect(screen.getByTestId('high-score')).toHaveTextContent('0');
      expect(localStorage.getItem(RECORD_KEY)).toBeNull();
    });
  });

  describe('URL の seed', () => {
    it('seed で指定した番号の盤面を作る', () => {
      openWith('?seed=20261225');

      // この番号の道筋は T字で、鬼は右端の3行目から入る
      expect(seedLabel()).toHaveTextContent('20261225');
      expect(oniPosition()).toBe('6,3');
    });

    it('同じ番号なら、同じ入力列で同じ結果になる（亥の刻を 410 点で生き延び、子の刻へ進める）', () => {
      openWith('?seed=20261225');
      expect(screen.getByTestId('hour')).toHaveTextContent('亥の刻。美福門の前。（1/4）');

      playSequence('↓↓→↑・・→→↑↑・↑');

      expect(screen.getByRole('status')).toHaveTextContent('亥の刻、12手を生き延びた。');
      expect(screen.getByTestId('score')).toHaveTextContent('410');
      // 夜はまだ続くので、今夜の最善点は出さない
      expect(screen.queryByTestId('best-score')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: '子の刻へ' }));

      expect(screen.getByTestId('hour')).toHaveTextContent('子の刻。東洞院。（2/4）');
      expect(screen.getByRole('status')).toHaveTextContent('残り 14 手');
      expect(screen.getByTestId('score')).toHaveTextContent('410');
      // 子の刻の辻には、鬼火（四角い枠）がいる
      expect(document.querySelector('[data-yokai="hi"]')).toHaveAttribute('data-kind', 'tsuji');
    });

    it.each(['?seed=abc', '?seed=-1', '?seed=1.5', '?seed=', '?seed=4294967296'])(
      '%s のように番号として読めないときは、時刻から番号を決める',
      (search) => {
        jest.spyOn(Date, 'now').mockReturnValue(1_700_000_123_456);

        openWith(search);

        expect(seedLabel()).toHaveTextContent('123456');
      }
    );
  });

  describe('seed の指定がないとき', () => {
    it('開いた時刻から番号を決める', () => {
      jest.spyOn(Date, 'now').mockReturnValue(1_700_000_654_321);

      openWith('');

      expect(seedLabel()).toHaveTextContent('654321');
      expect(document.querySelectorAll('[data-x][data-y]')).toHaveLength(49);
    });
  });

  describe('別の盤面', () => {
    it('「別の盤面」で、次の番号の盤面に替わり、最初からになる', () => {
      openWith('?seed=20261225');
      playSequence('↓↓');

      fireEvent.click(screen.getByRole('button', { name: '別の盤面' }));

      expect(seedLabel()).toHaveTextContent('20261226');
      expect(screen.getByRole('status')).toHaveTextContent('残り 12 手');
      expect(screen.getByTestId('score')).toHaveTextContent('0');
    });

    it('「もう一度」では、同じ番号の盤面のまま最初からになる', () => {
      openWith('?seed=20261225');
      playSequence('↓↓');

      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));

      expect(seedLabel()).toHaveTextContent('20261225');
      expect(oniPosition()).toBe('6,3');
    });
  });

  describe('判定用のログ', () => {
    it('遊んだ盤面の番号を、手番の記録といっしょに残す', () => {
      openWith('?seed=20261225');

      playSequence('↓');

      expect(JSON.parse(localStorage.getItem(PLAY_LOG_KEY) ?? '[]')).toMatchObject([{ seed: 20261225, turns: [{ step: 1 }] }]);
    });

    it('?dev=1 のときだけ、ログの集計を表示する', () => {
      openWith('?seed=20261225&dev=1');

      expect(screen.getByRole('region', { name: '判定用のログ' })).toBeInTheDocument();
    });

    it('ふだんは、ログの集計を表示しない', () => {
      openWith('?seed=20261225');

      expect(screen.queryByRole('region', { name: '判定用のログ' })).not.toBeInTheDocument();
    });
  });
});
