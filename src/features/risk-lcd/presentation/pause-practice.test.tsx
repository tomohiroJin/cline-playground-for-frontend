/**
 * 練習の設定・中断・音量・チュートリアルを、実際の画面を通して確かめる
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import RiskLcdGame from './RiskLcdGame';
import { setupMockAudioContext } from '../__tests__/test-helpers';
import { ANNOUNCE_BASE_MS, RESUME_READY_MS } from './ui-config';

const press = (key: string) => fireEvent.keyDown(document, { key });
const wait = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
const saved = () => JSON.parse(localStorage.getItem('rlcd12') ?? '{}');
const start = (save: object) => {
  localStorage.setItem('rlcd12', JSON.stringify(save));
  render(<RiskLcdGame />);
};

describe('練習・中断・音量', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    setupMockAudioContext();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe('練習の設定', () => {
    it('到達済みのステージと修飾を選んで始められる', () => {
      start({ plays: 3, bestSt: 4 });
      fireEvent.click(screen.getByText('PRACTICE', { selector: 'span' }));
      expect(screen.getByText('到達済みの ST1〜ST4 から選べます')).toBeInTheDocument();

      // 左へ回すと、到達した一番先のステージになる
      press('ArrowUp');
      press('ArrowUp');
      press('ArrowLeft');
      expect(screen.getByText('STAGE ◀ ST4 ▶')).toBeInTheDocument();
      expect(screen.getByText(/フェイクあり/)).toBeInTheDocument();
      press('ArrowDown');
      press('ArrowRight');
      press('ArrowDown');
      press('Enter');

      expect(screen.getByText('STAGE 4')).toBeInTheDocument();
      expect(screen.getByText(/⚠ DOUBLE THREAT ⚠/)).toBeInTheDocument();
    });

    it('終わっても記録と PT は残らず、次に開くと前回の設定から始まる', () => {
      start({ plays: 3, bestSt: 2, pts: 10 });
      const before = localStorage.getItem('rlcd12');
      fireEvent.click(screen.getByText('PRACTICE', { selector: 'span' }));
      fireEvent.click(screen.getByText('STAGE ◀ ST1 ▶'));
      fireEvent.click(screen.getByText('▶ START'));
      for (let i = 0; i < 600 && !screen.queryByText(/PRACTICE (OVER|CLEAR!)/); i++) wait(100);
      expect(screen.getByText(/PRACTICE (OVER|CLEAR!)/)).toBeInTheDocument();
      expect(localStorage.getItem('rlcd12')).toBe(before);

      press('Enter');
      fireEvent.click(screen.getByText('PRACTICE', { selector: 'span' }));
      expect(screen.getByText('STAGE ◀ ST2 ▶')).toBeInTheDocument();
    });
  });

  describe('中断', () => {
    const startRun = () => {
      // 障害が必ず左のレーンへ来るようにして、中央で待っても倒れないようにする
      jest.spyOn(Math, 'random').mockReturnValue(0);
      start({ plays: 3, pts: 10 });
      press('Enter');
      wait(ANNOUNCE_BASE_MS);
      expect(screen.getByText('1/8')).toBeInTheDocument();
    };

    it('止めている間は進まず、再開すると少し置いてから続く', () => {
      startRun();
      press('Escape');
      expect(screen.getByText('PAUSE')).toBeInTheDocument();
      wait(60_000);
      expect(screen.getByText('1/8')).toBeInTheDocument();
      expect(saved().plays).toBe(3);

      press('Enter');
      expect(screen.getByText('READY?')).toBeInTheDocument();
      wait(RESUME_READY_MS);
      expect(screen.queryByText('READY?')).not.toBeInTheDocument();
      wait(3000);
      expect(screen.getByText('2/8')).toBeInTheDocument();
    });

    it('画面のボタンで中断してタイトルへ戻ると、記録も PT も変わらない', () => {
      startRun();
      const before = localStorage.getItem('rlcd12');
      fireEvent.click(screen.getByLabelText('中断'));
      fireEvent.click(screen.getByText('タイトルへ戻る', { selector: 'span' }));
      expect(screen.queryByText('PAUSE')).not.toBeInTheDocument();
      wait(60_000);
      expect(localStorage.getItem('rlcd12')).toBe(before);

      // 続けて始めたランは、止まらずに動く
      press('Enter');
      wait(ANNOUNCE_BASE_MS);
      expect(screen.getByText('1/8')).toBeInTheDocument();
    });

    it('別のタブへ移ると中断する', () => {
      startRun();
      const hidden = jest.spyOn(document, 'hidden', 'get').mockReturnValue(true);
      fireEvent(document, new Event('visibilitychange'));
      hidden.mockRestore();
      expect(screen.getByText('PAUSE')).toBeInTheDocument();
    });
  });

  it('音量は押すたびに変わり、保存される。消音では音を作らない', () => {
    start({ plays: 3 });
    fireEvent.click(screen.getByText('SOUND ■■■'));
    expect(screen.getByText('SOUND ■■□')).toBeInTheDocument();
    fireEvent.click(screen.getByText('SOUND ■■□'));
    fireEvent.click(screen.getByText('SOUND ■□□'));
    expect(screen.getByText('SOUND OFF')).toBeInTheDocument();
    expect(saved().volume).toBe(0);

    wait(1000);
    expect(window.AudioContext).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('SOUND OFF'));
    wait(1000);
    expect(window.AudioContext).toHaveBeenCalled();
  });

  it('チュートリアルの「回避せよ」は、実際に避けるまで進めない', () => {
    start({ plays: 0 });
    press('Enter');
    press('Enter');
    expect(screen.getByText(/いまの場所は危険/)).toBeInTheDocument();
    press('Enter');
    expect(screen.getByText('── 回避せよ ──')).toBeInTheDocument();
    press('ArrowLeft');
    expect(screen.getByText('回避成功！ ● で次へ')).toBeInTheDocument();
    press('Enter');
    expect(screen.getByText('── どちらで待つ？ ──')).toBeInTheDocument();
  });

  it('チュートリアルの「どちらで待つ？」は、選ぶまで進めず、選んだ方の説明が出る', () => {
    start({ plays: 0 });
    ['Enter', 'Enter', 'ArrowLeft', 'Enter'].forEach(press);
    press('Enter');
    expect(screen.getByText('── どちらで待つ？ ──')).toBeInTheDocument();

    fireEvent.click(screen.getByText('×4'));
    expect(screen.getByText(/判定まで2段しかない/)).toBeInTheDocument();
    press('ArrowLeft');
    expect(screen.getByText(/逃げる時間がある/)).toBeInTheDocument();
    press('Enter');
    expect(screen.getByText('── ビルドを構築 ──')).toBeInTheDocument();
  });

  it('開いたまま装備を変えても、次のランに反映される', () => {
    // 避難所になるレーン（左右どちらか）を左に固定し、右の ×8 が見えるようにする
    jest.spyOn(Math, 'random').mockReturnValue(0);
    start({ plays: 3, sty: ['standard', 'highrisk'], eq: ['standard'], ui: ['slot2'] });
    fireEvent.click(screen.getByText('PLAY STYLE', { selector: 'span' }));
    fireEvent.click(screen.getAllByText('ハイリスク信者')[0]);
    press('Escape');
    fireEvent.click(screen.getByText('GAME START'));
    expect(screen.getByText('×8')).toBeInTheDocument();
  });
});
