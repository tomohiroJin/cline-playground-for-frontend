/**
 * 盤面の下の拒否理由と能力表示の枠（反復7 段階2・設計書 §4.0 a）
 */
import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { BoardInfoSlot, INSPECT_HINT_TEXT, STRIPE_LEGEND_SHORT_TEXT, STRIPE_LEGEND_TEXT } from './BoardInfoSlot';
import { buildPlates, type PlateModel } from './board-plates';
import { appliedCssOf, appliedValueOf } from './applied-css';
import { STRIPE_SWATCH_WIDTH_PX, cellBackgroundOf } from './board-colors';
import { BOARD_INFO_SLOT_HEIGHT_PX, INSPECT_ROW_HEIGHT_PX } from './layout-constants';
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

    expect(appliedValueOf(slot, 'height')).toBe(`${BOARD_INFO_SLOT_HEIGHT_PX}px`);
    expect(screen.getByTestId('rejection-line')).toBeEmptyDOMElement();
    expect(screen.getByTestId('inspect-hint')).toHaveTextContent(INSPECT_HINT_TEXT);
    // 置いた札は選択中でも開けること、敵と凡例からも開けることを導線で伝える（反復7 段階2・§4.3 #4）
    expect(INSPECT_HINT_TEXT).toMatch(/選択中も可/);
    expect(INSPECT_HINT_TEXT).toMatch(/敵/);
    expect(INSPECT_HINT_TEXT).toMatch(/凡例/);
  });

  it('拒否理由と能力表示が同時に出ても、同じ枠の中に収まる', () => {
    render(<BoardInfoSlot rejectionNotice="そこには置けない" inspectedPlate={arrowPlate()} />);
    const slot = screen.getByTestId('board-info-slot');

    expect(within(slot).getByText('そこには置けない')).toHaveAttribute('data-tone', 'opportunity');
    expect(within(slot).getByTestId('inspect-panel')).toBeInTheDocument();
    expect(screen.queryByTestId('inspect-hint')).not.toBeInTheDocument();
  });

  it('能力表示は1行の高さに固定し、チップは折り返さない', () => {
    render(<BoardInfoSlot inspectedPlate={arrowPlate()} />);
    const panel = screen.getByTestId('inspect-panel');

    expect(appliedValueOf(panel, 'height')).toBe(`${INSPECT_ROW_HEIGHT_PX}px`);
    expect(appliedValueOf(panel, 'flex-wrap')).toBe('nowrap');
  });
});

describe('敵の能力表示の行（反復7 段階2・§4.3 #4）', () => {
  it('敵の種類を渡すと、導線の代わりに同じ1行で敵の能力表示を出し、枠の高さは変わらない', () => {
    render(<BoardInfoSlot inspectedEnemyId="warden" />);
    const slot = screen.getByTestId('board-info-slot');

    expect(within(slot).getByTestId('enemy-inspect-panel')).toHaveTextContent('装甲4');
    expect(appliedValueOf(within(slot).getByTestId('enemy-inspect-panel'), 'height')).toBe(
      `${INSPECT_ROW_HEIGHT_PX}px`
    );
    expect(appliedValueOf(slot, 'height')).toBe(`${BOARD_INFO_SLOT_HEIGHT_PX}px`);
    expect(screen.queryByTestId('inspect-hint')).not.toBeInTheDocument();
  });

  it('設置物と敵が両方渡っても、1行に出すのは設置物だけ（行を2つにしない）', () => {
    render(<BoardInfoSlot inspectedPlate={arrowPlate()} inspectedEnemyId="warden" />);

    expect(screen.getByTestId('inspect-panel')).toBeInTheDocument();
    expect(screen.queryByTestId('enemy-inspect-panel')).not.toBeInTheDocument();
  });
});

describe('斜線の説明の行（画面の寸法の設計書 §3.5.1）', () => {
  /** stylis が最上位のカンマの後の空白を消すので、比べる前に空白を除く */
  const withoutSpaces = (value: string | undefined): string | undefined => value?.replace(/\s+/g, '');

  it('文言は本人に示したまま（長い文 29字・短い文 23字）', () => {
    expect(STRIPE_LEGEND_TEXT).toBe('赤い斜線：射程を持つ敵の攻撃が届く場所（置けるが削られる）');
    expect(STRIPE_LEGEND_SHORT_TEXT).toBe('斜線：射程の敵の攻撃が届く（置けるが削られる）');
    expect([...STRIPE_LEGEND_TEXT]).toHaveLength(29);
    expect([...STRIPE_LEGEND_SHORT_TEXT]).toHaveLength(23);
  });

  it('showStripeLegend を渡すと説明の行が出て、長い文と短い文の両方の span を含み、導線は出ない', () => {
    render(<BoardInfoSlot showStripeLegend />);
    const line = screen.getByTestId('stripe-legend');

    // jsdom は @container を評価しないので、表示の切り替えは E2E で測る。ここでは存在と文言だけ
    expect(line.querySelector('[data-variant="long"]')?.textContent).toBe(STRIPE_LEGEND_TEXT);
    expect(line.querySelector('[data-variant="short"]')?.textContent).toBe(STRIPE_LEGEND_SHORT_TEXT);
    expect(screen.getByTestId('stripe-legend-box')).toContainElement(line);
    expect(screen.queryByTestId('inspect-hint')).not.toBeInTheDocument();
  });

  it('渡さなければ導線が出て、説明の行は出ない', () => {
    render(<BoardInfoSlot />);

    expect(screen.getByTestId('inspect-hint')).toBeInTheDocument();
    expect(screen.queryByTestId('stripe-legend')).not.toBeInTheDocument();
  });

  it('能力表示と説明の行を両方渡すと能力表示を出す（能力表示が優先・行は1つ）', () => {
    render(<BoardInfoSlot inspectedPlate={arrowPlate()} showStripeLegend />);

    expect(screen.getByTestId('inspect-panel')).toBeInTheDocument();
    expect(screen.queryByTestId('stripe-legend')).not.toBeInTheDocument();
    expect(screen.queryByTestId('inspect-hint')).not.toBeInTheDocument();
  });

  it('見本は盤面の斜線と同じ背景で、幅は STRIPE_SWATCH_WIDTH_PX・高さは行の高さ', () => {
    render(<BoardInfoSlot showStripeLegend />);
    const swatch = screen.getByTestId('stripe-swatch');

    expect(withoutSpaces(appliedValueOf(swatch, 'background'))).toBe(
      withoutSpaces(cellBackgroundOf({ isPath: false, isThreatened: true }))
    );
    expect(appliedValueOf(swatch, 'width')).toBe(`${STRIPE_SWATCH_WIDTH_PX}px`);
    expect(appliedValueOf(swatch, 'height')).toBe(`${INSPECT_ROW_HEIGHT_PX}px`);
    expect(swatch).toHaveAttribute('aria-hidden', 'true');
  });

  it('説明の行と文の span に text-overflow と opacity が無い（省略記号の免除に入らない・見本を暗くしない）', () => {
    render(<BoardInfoSlot showStripeLegend />);
    const line = screen.getByTestId('stripe-legend');
    const targets = [
      screen.getByTestId('stripe-legend-box'),
      line,
      line.querySelector('[data-variant="long"]')!,
      line.querySelector('[data-variant="short"]')!,
    ];

    // 空虚にしないため、行そのものには宣言が実際に読めていることを先に表明する
    expect(appliedValueOf(line, 'white-space')).toBe('nowrap');
    targets.forEach((element) => {
      expect(appliedCssOf(element)).not.toContain('text-overflow');
      expect(appliedCssOf(element)).not.toContain('opacity');
    });
  });
});
