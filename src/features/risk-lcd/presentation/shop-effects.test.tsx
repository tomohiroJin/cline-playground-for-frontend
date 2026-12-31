/**
 * ショップの全品について、買う前と後で遊びの画面が変わることを確かめる
 *
 * 乱数を固定して同じ操作で1ラン遊び、買った場合と買わない場合の画面の記録を比べる。
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import RiskLcdGame from './RiskLcdGame';
import { setupMockAudioContext } from '../__tests__/test-helpers';
import { SHP, STY, STY_KEYS } from '../domain/game-config';
import type { ShopItem } from '../domain/types';

setupMockAudioContext();

const SAMPLE_MS = 200;

/** 装備を選んでから1ラン遊び、ゲーム画面と結果画面の移り変わりを記録する */
const playRun = (sty: string[], ui: string[], menu = 'GAME START'): string[] => {
  localStorage.setItem('rlcd12', JSON.stringify({ plays: 3, bestSt: 1, sty, ui, eq: ['standard'], volume: 0 }));
  const { unmount } = render(<RiskLcdGame />);

  // 持っているスタイルを順に装備してみる（一覧はショップより先に並ぶ）
  fireEvent.click(screen.getByText('PLAY STYLE', { selector: 'span' }));
  STY_KEYS.filter(id => id !== 'standard').forEach((id) => {
    fireEvent.click(screen.getAllByText(STY[id].nm)[0]);
  });
  fireEvent.keyDown(document, { key: 'Escape' });

  fireEvent.click(screen.getByText(menu, { selector: 'span' }));
  if (menu === 'DAILY') fireEvent.click(screen.getByText('▶ START DAILY'));

  const frames: string[] = [];
  for (let i = 0; i < 2000; i++) {
    // 中断ボタンは遊んでいる間だけ出る。消えたら倒れている
    const field = document.querySelector('[aria-label="中断"]')?.parentElement;
    if (!field) break;
    frames.push(field.innerHTML);
    // パークは先頭を選ぶ。プレイ中の決定は何も起こさない
    if (field.textContent?.includes('PERK SELECT')) fireEvent.keyDown(document, { key: 'Enter' });
    act(() => { jest.advanceTimersByTime(SAMPLE_MS); });
  }
  act(() => { jest.advanceTimersByTime(2000); });
  // 次に買う物は持ち物そのものなので、遊びの条件の比較には含めない
  document.querySelector('[data-testid="next-unlock"]')?.remove();
  frames.push(screen.getByText('PRESS ANY BUTTON').parentElement?.innerHTML ?? '');
  unmount();
  return frames;
};

describe('ショップの品の効果', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-01T12:00:00'));
    localStorage.clear();
    // 障害は左（同時障害なら左と中央）に固定する
    jest.spyOn(Math, 'random').mockReturnValue(0);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('同じ条件なら、記録は毎回同じになる（比べ方の確認）', () => {
    expect(playRun(['standard'], [])).toEqual(playRun(['standard'], []));
  });

  it.each(SHP.map((item): [string, ShopItem] => [item.nm, item]))('%s は、買うと画面が変わる', (_name, item) => {
    // 枠を増やす品は、装備できるスタイルが余っていないと効果が出ない
    const isSlot = item.id === 'slot2' || item.id === 'slot3';
    const sty = isSlot ? [...STY_KEYS] : ['standard'];
    const ui = item.id === 'slot3' ? ['slot2'] : [];
    const before = playRun(sty, ui);
    const after = item.tp === 's' ? playRun([...sty, item.id], ui) : playRun(sty, [...ui, item.id]);

    expect(before.length).toBeGreaterThan(50);
    expect(after).not.toEqual(before);
  });

  it('デイリーでは、獲得 PT 以外は何を買っても変わらない', () => {
    const unlocks = SHP.filter(item => item.tp === 'u' && item.id !== 'gold').map(item => item.id);
    expect(playRun([...STY_KEYS], unlocks, 'DAILY')).toEqual(playRun(['standard'], [], 'DAILY'));
  });
});
