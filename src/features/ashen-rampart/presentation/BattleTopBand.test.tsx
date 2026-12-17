/**
 * 戦闘の上の帯のテスト（反復7 画面の寸法・設計書 §3.2）
 *
 * ライフ・危険・一時停止は RunStatusBar.test.tsx から移した（表明は変えていない）。
 */
import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { BattleTopBand } from './BattleTopBand';

type BandProps = React.ComponentProps<typeof BattleTopBand>;

const renderBand = (overrides: Partial<BandProps> = {}) => {
  const props: BandProps = {
    life: 12,
    isDanger: false,
    isLeaking: false,
    isPaused: false,
    onTogglePause: jest.fn(),
    ...overrides,
  };
  return render(<BattleTopBand {...props} />);
};

describe('BattleTopBand', () => {
  it('ライフが数値で示される', () => {
    renderBand();
    expect(screen.getByText('残り 12')).toBeInTheDocument();
  });

  it('危険のときは警告テキストが加わる（色だけに依存しない）', () => {
    renderBand({ life: 2, isDanger: true });
    expect(screen.getByText('残り 2')).toBeInTheDocument();
    expect(screen.getByText('危険')).toBeInTheDocument();
  });

  it('一時停止ボタンで onTogglePause が呼ばれる', () => {
    const onTogglePause = jest.fn();
    renderBand({ onTogglePause });
    fireEvent.click(screen.getByRole('button', { name: '一時停止' }));
    expect(onTogglePause).toHaveBeenCalledTimes(1);
  });

  it('一時停止中はラベルが変わる', () => {
    renderBand({ isPaused: true });
    expect(screen.getByRole('button', { name: '再開' })).toBeInTheDocument();
  });

  it('シードのラベル・欄が画面に無い（遊ぶ人に開発用の要素を見せない）', () => {
    renderBand();
    expect(screen.queryByLabelText('シード')).not.toBeInTheDocument();
    expect(screen.queryByText('シード')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('漏れの最中はライフが危険色になり、危険の文字も出る', () => {
    const { container } = renderBand({ isLeaking: true });
    expect(container.querySelector('[data-leaking="true"]')).not.toBeNull();
    expect(screen.getByTestId('danger-slot')).toHaveTextContent('危険');
  });

  it('危険の欄は空でも描かれ、危険が出ても帯の欄の数は変わらない', () => {
    const { container, rerender } = renderBand();
    expect(screen.getByTestId('danger-slot')).toBeEmptyDOMElement();
    const before = container.querySelectorAll('[data-testid="battle-top-band"] > *').length;

    rerender(
      <BattleTopBand
        life={2}
        isDanger
        isLeaking={false}
        isPaused={false}
        onTogglePause={jest.fn()}
      />
    );

    expect(screen.getByTestId('danger-slot')).toHaveTextContent('危険');
    expect(container.querySelectorAll('[data-testid="battle-top-band"] > *').length).toBe(before);
  });

  it('遠征の帯・ライフ・危険・一時停止を1つの帯に持つ', () => {
    render(
      <BattleTopBand
        banner={<div role="status" aria-label="遠征の進み具合">層 1 / 3</div>}
        life={2}
        isDanger
        isLeaking={false}
        isPaused={false}
        onTogglePause={jest.fn()}
      />
    );
    const band = screen.getByTestId('battle-top-band');
    expect(within(band).getByRole('status', { name: '遠征の進み具合' })).toBeInTheDocument();
    expect(within(band).getByText(/残り 2/)).toBeInTheDocument();
    expect(within(band).getByTestId('danger-slot')).toHaveTextContent('危険');
    expect(within(band).getByRole('button', { name: '一時停止' })).toBeInTheDocument();
  });
});
