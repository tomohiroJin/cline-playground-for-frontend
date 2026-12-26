/**
 * 予兆の表示のテスト
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { OmenNotice } from './OmenNotice';
import { makeRun } from '../../../__tests__/test-helpers';
import { DIFFS } from '../../../domain/constants/difficulty';
import type { Evolution } from '../../../domain/types/evolution';

const spirit: Evolution = { n: '', d: '', t: 'rit', r: 0, e: {}, tags: ['spirit'] };
const dd = { ...DIFFS[1], omen: { need: 4, step: 0.05 } };
const show = (count: number) =>
  render(<OmenNotice run={makeRun({ dd, omen: 'spirit', evs: Array(count).fill(spirit) })} />);

describe('OmenNotice', () => {
  it('恐れるタグと備えの数、足りないときの怒りの強さを出す', () => {
    show(2);
    expect(screen.getByRole('note', { name: '予兆' })).toHaveTextContent('👻霊の進化を恐れる 2/4枚');
    expect(screen.getByRole('note')).toHaveTextContent('毎ターン最大HPの10%ずつ増える');
  });

  it('備えが足りたら、怒らないと知らせる', () => {
    show(4);
    expect(screen.getByRole('note')).toHaveTextContent('最終ボスは怒らない');
  });

  it('予兆の無いランでは何も出さない', () => {
    const { container } = render(<OmenNotice run={makeRun()} />);
    expect(container).toBeEmptyDOMElement();
  });
});
