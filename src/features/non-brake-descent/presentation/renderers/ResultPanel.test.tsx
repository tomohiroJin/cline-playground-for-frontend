import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ScoreBreakdown } from '../../domain/score-breakdown';
import type { DeathType } from '../../domain/types';
import { ResultPanel } from './ResultPanel';
import type { ResultPanelProps } from './ResultPanel';

const POINTS: ScoreBreakdown = { ramp: 2400, combo: 700, item: 1000, enemy: 300, nearMiss: 450, speed: 80, time: 0 };

const renderPanel = (overrides: Partial<ResultPanelProps> = {}) =>
  render(
    <ResultPanel
      isClear={false} death="rock" points={POINTS} maxCombo={3} hiScore={9000} isNewHighScore={false} godMode={false}
      reachedRamp={24} totalRamps={100} frame={0} isMobile={false} onRetrySameCourse={jest.fn()} onTitle={jest.fn()}
      {...overrides}
    />
  );

describe('ResultPanel', () => {
  it('表示した内訳の合計が、表示したスコアと一致すること', () => {
    renderPanel();
    const shown = screen.getAllByRole('definition').map(node => Number(node.textContent));
    expect(shown).toHaveLength(7);
    const total = shown.reduce((sum, value) => sum + value, 0);
    expect(total).toBe(4930);
    expect(screen.getByText(`SCORE: ${total}`)).toBeInTheDocument();
    expect(screen.getByText('C ランクまで あと 1570')).toBeInTheDocument();
    expect(screen.getByText('最大コンボ 3x')).toBeInTheDocument();
  });

  it.each<[DeathType, string]>([
    ['fall', '穴に落ちた'],
    ['rock', '岩に激突した'],
    ['enemy', 'HIGH で敵に触れた'],
  ])('死因 %s を「%s」と出すこと', (death, text) => {
    renderPanel({ death });
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('クリアでは死因を出さないこと', () => {
    renderPanel({ isClear: true, death: undefined });
    expect(screen.getByText('★ ESCAPE SUCCESS! ★')).toBeInTheDocument();
    expect(screen.queryByText(/激突|落ちた|触れた/)).not.toBeInTheDocument();
  });

  it('無敵モードでは、記録に残らないことを伝えること', () => {
    renderPanel({ godMode: true });
    expect(screen.getByText('無敵モードのため、記録には残りません')).toBeInTheDocument();
    expect(screen.queryByText(/HIGH SCORE/)).not.toBeInTheDocument();
  });

  it('ボタンを押しても、画面のタップ（新しいコースで再挑戦）は起きないこと', () => {
    const onTap = jest.fn();
    const onTitle = jest.fn();
    const { container } = render(<div onClick={onTap} />);
    const box = container.firstElementChild as HTMLElement;
    render(
      <ResultPanel
        isClear={false} death="rock" points={POINTS} maxCombo={0} hiScore={0} isNewHighScore={false} godMode={false}
        reachedRamp={1} totalRamps={100} frame={0} isMobile onRetrySameCourse={jest.fn()} onTitle={onTitle}
      />,
      { container: box }
    );
    fireEvent.click(within(box).getByRole('button', { name: 'タイトルへ' }));
    expect(onTitle).toHaveBeenCalledTimes(1);
    expect(onTap).not.toHaveBeenCalled();
  });
});
