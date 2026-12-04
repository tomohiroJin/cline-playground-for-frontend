/**
 * 盤面の下の拒否理由と能力表示の枠（反復7 段階2・設計書 §4.0 a）
 */
import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { BoardInfoSlot, INSPECT_HINT_TEXT } from './BoardInfoSlot';
import { buildPlates, type PlateModel } from './board-plates';
import { appliedValueOf } from './applied-css';
import { INSPECT_WRAP_SLOT_PX } from './layout-constants';
import { createCombatState } from '../domain/combat/combat-state';

const arrowPlate = (): PlateModel => {
  const state = {
    ...createCombatState({ drawPile: [], hand: [], graveyard: [] }, []),
    units: [{ cardId: 'arrow-tower', pos: { x: 1, y: 1 }, hp: 8, maxHp: 8, cooldownLeft: 0 }],
  };
  const plate = buildPlates(state)[0];
  if (!plate) throw new Error('前提が壊れています: 弓兵の台座がありません');
  return plate;
};

describe('BoardInfoSlot', () => {
  it('何も出ていないときも同じ高さを占め、能力表示の導線を出す', () => {
    render(<BoardInfoSlot />);
    const slot = screen.getByTestId('board-info-slot');

    expect(appliedValueOf(slot, 'height')).toBe(`${INSPECT_WRAP_SLOT_PX}px`);
    expect(screen.getByTestId('rejection-line')).toBeEmptyDOMElement();
    expect(screen.getByTestId('inspect-hint')).toHaveTextContent(INSPECT_HINT_TEXT);
    // 置いた札は選択中でも開けること、敵からも開けることを導線で伝える（反復7 段階2・§4.3 #4）
    expect(INSPECT_HINT_TEXT).toMatch(/選択中も可/);
    expect(INSPECT_HINT_TEXT).toMatch(/敵/);
    // 凡例はこのステージの敵の一覧に置き換えた（画面の寸法の設計書 §3.3）。無い入口を案内しない
    expect(INSPECT_HINT_TEXT).not.toContain('凡例');
  });

  it('拒否理由と能力表示が同時に出ても、同じ枠の中に収まる', () => {
    render(<BoardInfoSlot rejectionNotice="そこには置けない" inspectedPlate={arrowPlate()} />);
    const slot = screen.getByTestId('board-info-slot');

    expect(within(slot).getByText('そこには置けない')).toHaveAttribute('data-tone', 'opportunity');
    expect(within(slot).getByTestId('inspect-panel')).toBeInTheDocument();
    expect(screen.queryByTestId('inspect-hint')).not.toBeInTheDocument();
  });

  it('能力表示は情報の列の中で折り返し、高さは外側の枠が予約する（画面の寸法の設計書 §3.2）', () => {
    render(<BoardInfoSlot inspectedPlate={arrowPlate()} />);
    const panel = screen.getByTestId('inspect-panel');

    expect(appliedValueOf(panel, 'flex-wrap')).toBe('wrap');
    expect(appliedValueOf(panel, 'height')).toBeUndefined();
    expect(appliedValueOf(screen.getByTestId('board-info-slot'), 'height')).toBe(`${INSPECT_WRAP_SLOT_PX}px`);
  });

  it('導線の文は折り返しを許す（列の幅 320px でも切らない）', () => {
    render(<BoardInfoSlot />);
    expect(appliedValueOf(screen.getByTestId('inspect-hint'), 'white-space')).toBeUndefined();
  });
});

describe('敵の能力表示の行（反復7 段階2・§4.3 #4）', () => {
  it('敵の種類を渡すと、導線の代わりに同じ枠で敵の能力表示を出し、枠の高さは変わらない', () => {
    render(<BoardInfoSlot inspectedEnemyId="warden" />);
    const slot = screen.getByTestId('board-info-slot');

    expect(within(slot).getByTestId('enemy-inspect-panel')).toHaveTextContent('装甲4');
    expect(appliedValueOf(within(slot).getByTestId('enemy-inspect-panel'), 'flex-wrap')).toBe('wrap');
    expect(appliedValueOf(slot, 'height')).toBe(`${INSPECT_WRAP_SLOT_PX}px`);
    expect(screen.queryByTestId('inspect-hint')).not.toBeInTheDocument();
  });

  it('設置物と敵が両方渡っても、1行に出すのは設置物だけ（行を2つにしない）', () => {
    render(<BoardInfoSlot inspectedPlate={arrowPlate()} inspectedEnemyId="warden" />);

    expect(screen.getByTestId('inspect-panel')).toBeInTheDocument();
    expect(screen.queryByTestId('enemy-inspect-panel')).not.toBeInTheDocument();
  });
});
