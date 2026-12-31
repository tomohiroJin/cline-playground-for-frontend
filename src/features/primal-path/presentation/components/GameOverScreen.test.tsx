/**
 * 終了画面のテスト
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import type { RunState } from '../../domain/types/game-state';
import type { SaveData } from '../../domain/types/save';
import { DIFFS } from '../../domain/constants/difficulty';
import { makeRun, makeSave } from '../../__tests__/test-helpers';
import { GameOverScreen } from './GameOverScreen';

const dispatch = jest.fn();

function renderOver(run: Partial<RunState>, won: boolean, save: Partial<SaveData> = {}) {
  return render(
    <GameOverScreen run={makeRun(run)} won={won} save={makeSave(save)} dispatch={dispatch} playSfx={jest.fn()} />,
  );
}

const finalBoss = { n: '氷の神獣', hp: 1369, mhp: 1414, atk: 30, def: 7, bone: 10, boss: true, armor: 45 };

beforeEach(() => dispatch.mockClear());

describe('負けたとき', () => {
  it('倒された相手の名前と、残りの HP・装甲・予兆の不足が出る', () => {
    renderOver({ hp: 0, cBT: 'final', en: finalBoss, dd: DIFFS[1], di: 1, omen: 'fire' }, false);
    expect(screen.getByText(/氷の神獣/)).toBeInTheDocument();
    expect(screen.getByText(/残り HP 1369\/1414/)).toHaveTextContent('装甲 45/1414');
    expect(screen.getByText(/予兆の備えが4枚足りず/)).toBeInTheDocument();
  });

  it('次の一手が1つ出る', () => {
    renderOver({ hp: 0, en: { n: 'オオカミ', hp: 5, mhp: 35, atk: 7, def: 1, bone: 2, trait: 'flurry' } }, false);
    expect(screen.getByText(/次の一手/).parentElement).toHaveTextContent('「連撃」の敵に備える。2回攻撃。DEFが2回効くので、守りを固めると軽い');
  });

  it('時間切れは、相手がいなくても理由が分かる', () => {
    renderOver({ timeLimit: 600 }, false);
    expect(screen.getByText(/制限時間が切れた/)).toBeInTheDocument();
  });
});

describe('勝ったとき', () => {
  it('初クリアで、氷河期が開いたことが出る', () => {
    renderOver({}, true, { clears: 1, best: { 0: 1 } });
    expect(screen.getByText('❄️ 難易度「氷河期」')).toBeInTheDocument();
  });

  it('何も開かない回は、開いた知らせを出さない', () => {
    renderOver({}, true, { clears: 4, best: { 0: 1 } });
    expect(screen.queryByText(/新しく開いた/)).not.toBeInTheDocument();
  });
});

describe('終了画面からの行き先', () => {
  it('同じ難易度・周回・始祖で、すぐに次のランを始める', () => {
    renderOver({ hp: 0, di: 1, loopCount: 2, totemId: 'pack' }, false);
    fireEvent.click(screen.getByRole('button', { name: /同じ設定でもう一度/ }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'START_RUN', di: 1, loopOverride: 2, totemId: 'pack' });
  });

  it('チャレンジは、同じチャレンジで始める', () => {
    renderOver({ hp: 0, di: 0, totemId: 'pack', challengeId: 'fragile' }, false);
    fireEvent.click(screen.getByRole('button', { name: /同じ設定でもう一度/ }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'START_CHALLENGE', challengeId: 'fragile', di: 0, totemId: 'pack' });
  });

  it('買える文明ツリーの数を出し、ツリーへ行ける', () => {
    renderOver({ hp: 0 }, false, { bones: 15 });
    fireEvent.click(screen.getByRole('button', { name: /文明ツリー（いま買える強化 2種）/ }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'GO_TREE' });
  });
});

it('統計は畳んであり、押すと開く', () => {
  renderOver({ hp: 0, kills: 7 }, false);
  expect(screen.queryByText('撃破数')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /ラン統計/ }));
  expect(screen.getByText('撃破数')).toBeInTheDocument();
});
