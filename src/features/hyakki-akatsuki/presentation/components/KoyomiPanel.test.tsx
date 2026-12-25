import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { KoyomiPanel } from './KoyomiPanel';
import { tonightOf } from '../../application/daily';
import type { DailyRecord } from '../../application/daily';

const open = (date: string, daily: DailyRecord = {}): void => {
  const [year, month, day] = date.split('-').map(Number);
  render(<KoyomiPanel tonight={tonightOf({ year, month, day })} daily={daily} />);
};

const dayCell = (day: number): HTMLElement => {
  const cell = document.querySelector<HTMLElement>(`[data-day="${day}"]`);
  if (cell === null) throw new Error(`${day}日のマスがない`);
  return cell;
};

const yagyoDays = (): ReadonlyArray<number> =>
  [...document.querySelectorAll<HTMLElement>('[data-yagyo="true"]')].map((cell) => Number(cell.dataset.day));

describe('KoyomiPanel（暦）', () => {
  it('今夜の月を、ひと月ぶん並べる', () => {
    open('2027-01-01');

    expect(screen.getByRole('region', { name: '暦' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('暦 2027年1月');
    expect(document.querySelectorAll('[data-day]')).toHaveLength(31);
  });

  it('うるう年の2月は29日ぶん', () => {
    open('2028-02-10');

    expect(document.querySelectorAll('[data-day]')).toHaveLength(29);
  });

  it('月の1日を、曜日の位置に合わせる（2027年1月1日は金曜）', () => {
    open('2027-01-01');

    const items = [...screen.getByRole('list', { name: '2027年1月' }).children];

    // 曜日の見出し7つ、空きが5つ（日〜木）、そのあとに1日
    expect(items[7 + 5]).toHaveAttribute('data-day', '1');
    expect(items.slice(0, 7).map((item) => item.textContent)).toEqual(['日', '月', '火', '水', '木', '金', '土']);
  });

  it('2027年1月の百鬼夜行日は、1日・13日・25日。「百」の印を重ねる（色だけで示さない）', () => {
    open('2027-01-01');

    expect(yagyoDays()).toEqual([1, 13, 25]);
    expect(dayCell(13)).toHaveTextContent('百');
    expect(dayCell(13)).toHaveAccessibleName('13日、壬辰、百鬼夜行日');
    expect(dayCell(9)).not.toHaveTextContent('百');
    expect(dayCell(9)).toHaveAccessibleName('9日、戊子');
  });

  it('立春をまたぐ2027年2月は、子の日のうち立春よりあとの日だけが当たる', () => {
    open('2027-02-10');

    // 2日は子の日だが、まだ節月12月（辰の日が当たる月）。6日は辰の日だが、もう節月1月
    expect(yagyoDays()).toEqual([14, 26]);
  });

  it('今夜の日に印を付ける', () => {
    open('2027-01-13');

    expect(document.querySelectorAll('[data-today="true"]')).toHaveLength(1);
    expect(dayCell(13)).toHaveAttribute('aria-current', 'date');
    expect(dayCell(13)).toHaveAccessibleName('13日、壬辰、百鬼夜行日、今夜');
  });

  it('日ごとに、十二支を出す', () => {
    open('2026-12-25');

    expect(dayCell(25)).toHaveTextContent('酉');
    expect(dayCell(23)).toHaveTextContent('未');
  });

  describe('説明', () => {
    it('今夜の干支と、当たる十二支と、次の百鬼夜行日を書く。「一説」と添える', () => {
      open('2026-12-25');

      const panel = within(screen.getByTestId('koyomi'));
      expect(panel.getByTestId('koyomi-kanshi')).toHaveTextContent('癸酉');
      expect(panel.getByTestId('koyomi-branch')).toHaveTextContent('辰');
      expect(panel.getByTestId('koyomi-next')).toHaveTextContent('1月1日');
      expect(screen.getByTestId('koyomi')).toHaveTextContent('節気で数えた月は11月');
      expect(screen.getByTestId('koyomi')).toHaveTextContent('百鬼夜行日に当たる（一説）');
      expect(screen.getByTestId('koyomi')).not.toHaveTextContent('今夜が、その日');
    });

    it('百鬼夜行日の夜は、今夜がその日で、行列が1体多いと書く', () => {
      open('2027-01-01');

      expect(screen.getByTestId('koyomi')).toHaveTextContent('今夜が、その日。行列は、どの刻も1体多い。');
      expect(screen.getByTestId('koyomi-next')).toHaveTextContent('1月13日');
    });

    it('節入り日の表がある年は、近似の断り書きを出さない', () => {
      open('2030-12-31');

      expect(screen.queryByTestId('koyomi-approximate')).not.toBeInTheDocument();
    });

    it('節入り日の表に無い年は、近似だと分かる断り書きを出す', () => {
      open('2031-01-01');

      expect(screen.getByTestId('koyomi-approximate')).toHaveTextContent('近似');
    });
  });

  describe('日替わりの記録', () => {
    it('遊んだ日に、その夜の得点を出す', () => {
      open('2027-01-13', { '2027-01-01': { score: 2150, result: 'survived' }, '2027-01-12': { score: 30, result: 'caught' } });

      expect(dayCell(1)).toHaveTextContent('2150');
      expect(dayCell(1)).toHaveAccessibleName('1日、庚辰、百鬼夜行日、2150点');
      expect(dayCell(12)).toHaveTextContent('30');
      expect(screen.getAllByTestId('koyomi-score')).toHaveLength(2);
    });

    it('ほかの月の記録は出さない', () => {
      open('2027-01-13', { '2026-12-25': { score: 410, result: 'survived' } });

      expect(screen.queryByTestId('koyomi-score')).not.toBeInTheDocument();
    });
  });
});
