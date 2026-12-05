import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MoreBelowScroll, MORE_BELOW_TEXT, isMoreBelow } from './MoreBelowScroll';

const setSize = (el: HTMLElement, size: { scrollHeight: number; clientHeight: number; scrollTop?: number }) => {
  Object.defineProperty(el, 'scrollHeight', { configurable: true, value: size.scrollHeight });
  Object.defineProperty(el, 'clientHeight', { configurable: true, value: size.clientHeight });
  Object.defineProperty(el, 'scrollTop', { configurable: true, writable: true, value: size.scrollTop ?? 0 });
};

describe('isMoreBelow', () => {
  it('下に隠れた中身があるときだけ真（1px の許容）', () => {
    expect(isMoreBelow({ scrollTop: 0, clientHeight: 100, scrollHeight: 150 })).toBe(true);
    expect(isMoreBelow({ scrollTop: 50, clientHeight: 100, scrollHeight: 150 })).toBe(false);
    expect(isMoreBelow({ scrollTop: 49, clientHeight: 100, scrollHeight: 150 })).toBe(false);
    expect(isMoreBelow({ scrollTop: 0, clientHeight: 100, scrollHeight: 100 })).toBe(false);
  });
});

describe('MoreBelowScroll（画面の寸法の設計書 §3.2）', () => {
  const renderIt = () =>
    render(
      <MoreBelowScroll scrollTestId="info-enemies" hintTestId="info-more-below">
        <p>中身</p>
      </MoreBelowScroll>
    );

  it('続きの行は常に DOM にあり、隠れた中身が無いときは visibility: hidden', () => {
    renderIt();
    const hint = screen.getByTestId('info-more-below');
    expect(hint).toHaveTextContent(MORE_BELOW_TEXT);
    expect(hint).toHaveStyle({ visibility: 'hidden' });
  });

  it('スクロールすると判定し直し、一番下で隠れる', () => {
    renderIt();
    const box = screen.getByTestId('info-enemies');
    setSize(box, { scrollHeight: 150, clientHeight: 100, scrollTop: 0 });
    fireEvent.scroll(box);
    expect(screen.getByTestId('info-more-below')).toHaveStyle({ visibility: 'visible' });
    setSize(box, { scrollHeight: 150, clientHeight: 100, scrollTop: 50 });
    fireEvent.scroll(box);
    expect(screen.getByTestId('info-more-below')).toHaveStyle({ visibility: 'hidden' });
  });

  it('欄は枠の中のスクロールを許す印を持つ（E2E の条件2の例外）', () => {
    renderIt();
    expect(screen.getByTestId('info-enemies')).toHaveAttribute('data-scroll-allowed', 'true');
  });
});
