import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ScrollFrame } from '../domain/scroll';
import EmakiScroll from './EmakiScroll';

const FRAMES: ReadonlyArray<ScrollFrame> = [
  {
    yokai: { id: 'oni', card: '鬼', name: '青鬼', hint: '先を行くもの', riddle: '先に立つ青', riddleOrder: '', candidates: [] },
    state: 'solved',
    puzzleIndex: 0,
    picture: [
      [true, false],
      [false, true],
    ],
    seal: 'shu',
  },
  {
    yokai: { id: 'onibi', card: '火', name: '鬼火', hint: '火をまとうもの', riddle: '誰も持たない灯', riddleOrder: '', candidates: [] },
    state: 'open',
    puzzleIndex: 1,
    picture: undefined,
    seal: undefined,
  },
  {
    yokai: { id: 'karakasa', card: '傘', name: '唐傘', hint: '足の足りぬもの', riddle: '開けば人、閉じれば棒', riddleOrder: '', candidates: [] },
    state: 'locked',
    puzzleIndex: 2,
    picture: undefined,
    seal: undefined,
  },
  {
    yokai: { id: 'biwa', card: '琵', name: '琵琶', hint: '人の手を離れた道具', riddle: '弾き手のいない四つの糸', riddleOrder: '', candidates: [] },
    state: 'unavailable',
    puzzleIndex: undefined,
    picture: undefined,
    seal: undefined,
  },
];

const renderScroll = (onOpen: (index: number) => void = () => undefined) =>
  render(<EmakiScroll frames={FRAMES} onOpen={onOpen} />);

describe('EmakiScroll（絵巻）', () => {
  it('枠を名簿の順に並べ、それぞれの状態を名前で伝える', () => {
    renderScroll();

    expect(screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      '一 青鬼（朱印：朱）',
      '二 控え「火をまとうもの」を写す',
      '三 控え「足の足りぬもの」（まだ開いていない）',
      '四 控え「人の手を離れた道具」（まだ写せない）',
    ]);
  });

  it('右から左へ読む並びにする', () => {
    renderScroll();

    expect(screen.getByRole('list', { name: '絵巻' })).toHaveStyle({ 'flex-direction': 'row-reverse' });
  });

  it('解いた枠には、名札と朱印と、写した絵を見せる', () => {
    renderScroll();

    const frame = screen.getByRole('button', { name: '一 青鬼（朱印：朱）' });

    expect([frame.textContent, frame.querySelectorAll('[data-ink="true"]').length]).toEqual(['青鬼朱', 2]);
  });

  it('解いていない枠には、控えの前半だけを見せる（続きと名前は見せない）', () => {
    renderScroll();

    expect(screen.getByRole('button', { name: '二 控え「火をまとうもの」を写す' })).toHaveTextContent(/^火をまとうもの$/);
  });

  it('控えは縦書きにする', () => {
    renderScroll();

    expect(screen.getByText('火をまとうもの')).toHaveStyle({ 'writing-mode': 'vertical-rl' });
  });

  it('写せる枠を選ぶと、その問題の番号を知らせる', async () => {
    const onOpen = jest.fn();
    renderScroll(onOpen);

    await userEvent.click(screen.getByRole('button', { name: '二 控え「火をまとうもの」を写す' }));

    expect(onOpen).toHaveBeenCalledWith(1);
  });

  it('解いた枠を選ぶと、その問題を見返せる', async () => {
    const onOpen = jest.fn();
    renderScroll(onOpen);

    await userEvent.click(screen.getByRole('button', { name: '一 青鬼（朱印：朱）' }));

    expect(onOpen).toHaveBeenCalledWith(0);
  });

  it('まだ開いていない枠と、まだ問題の無い枠は選べない', () => {
    renderScroll();

    expect(screen.getAllByRole('button').map((button) => button.hasAttribute('disabled'))).toEqual([
      false,
      false,
      true,
      true,
    ]);
  });
});

describe('EmakiScroll の始まりの位置', () => {
  /** jsdom には scrollIntoView が無いので、呼ばれた要素の名前を控える代わりを置く */
  const scrolled: string[] = [];
  const original = Element.prototype.scrollIntoView;
  beforeEach(() => {
    scrolled.length = 0;
    Element.prototype.scrollIntoView = function record(this: Element) {
      scrolled.push(this.querySelector('button')?.getAttribute('aria-label') ?? '');
    };
  });
  afterEach(() => {
    Element.prototype.scrollIntoView = original;
  });

  it('続きの枠が見える位置から始める', () => {
    render(<EmakiScroll frames={FRAMES} resumeIndex={1} onOpen={() => undefined} />);

    expect(scrolled).toEqual(['二 控え「火をまとうもの」を写す']);
  });

  it('12体がそろっていたら、赤い円が見える位置から始める', () => {
    render(<EmakiScroll frames={FRAMES} onOpen={() => undefined} onOpenEnding={() => undefined} />);

    expect(scrolled).toEqual(['巻末の赤い円（結末を読む）']);
  });
});

describe('EmakiScroll の巻末の赤い円', () => {
  it('12体がそろうまでは、赤い円を出さない', () => {
    renderScroll();

    expect(screen.queryByRole('button', { name: '巻末の赤い円（結末を読む）' })).toBeNull();
  });

  it('12体がそろうと、いちばん左（並びの最後）に赤い円を置く', () => {
    render(<EmakiScroll frames={FRAMES} onOpen={() => undefined} onOpenEnding={() => undefined} />);

    expect(screen.getAllByRole('button').at(-1)?.getAttribute('aria-label')).toBe('巻末の赤い円（結末を読む）');
  });

  it('赤い円を選ぶと、結末を開く', async () => {
    const onOpenEnding = jest.fn();
    render(<EmakiScroll frames={FRAMES} onOpen={() => undefined} onOpenEnding={onOpenEnding} />);

    await userEvent.click(screen.getByRole('button', { name: '巻末の赤い円（結末を読む）' }));

    expect(onOpenEnding).toHaveBeenCalledTimes(1);
  });
});
