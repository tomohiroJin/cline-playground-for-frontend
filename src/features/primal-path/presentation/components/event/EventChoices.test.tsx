/**
 * EventChoices コンポーネントテスト
 */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { EventChoices } from './EventChoices';
import type { EventChoice } from '../../../domain/types/event';
import { RANDOM_EVENTS } from '../../../domain/constants/event';
import { makeRun } from '../../../__tests__/test-helpers';

describe('EventChoices', () => {
  const mockOnChoose = jest.fn();

  const choices: EventChoice[] = [
    {
      label: '骨30で取引する',
      description: '骨を消費してATK+8を得る',
      effect: { type: 'stat_change', stat: 'atk', value: 8 },
      riskLevel: 'safe',
      cost: { type: 'bone', amount: 30 },
    },
    {
      label: '立ち去る',
      description: '何も起こらない',
      effect: { type: 'nothing' },
      riskLevel: 'safe',
    },
  ];

  beforeEach(() => {
    mockOnChoose.mockClear();
  });

  it('選択肢が全て表示される', () => {
    // Arrange & Act
    render(<EventChoices choices={choices} run={makeRun({ bE: 100 })} onChoose={mockOnChoose} />);

    // Assert
    expect(screen.getByText(/骨30で取引する/)).toBeInTheDocument();
    expect(screen.getByText(/立ち去る/)).toBeInTheDocument();
  });

  it('選択肢をクリックすると onChoose が呼ばれる', () => {
    // Arrange
    render(<EventChoices choices={choices} run={makeRun({ bE: 100 })} onChoose={mockOnChoose} />);

    // Act
    fireEvent.click(screen.getByText(/立ち去る/).closest('button')!);

    // Assert
    expect(mockOnChoose).toHaveBeenCalledTimes(1);
  });

  it('骨コスト不足時にボタンが disabled になる', () => {
    // Arrange & Act
    render(<EventChoices choices={choices} run={makeRun({ bE: 10 })} onChoose={mockOnChoose} />);

    // Assert
    const tradeBtn = screen.getByText(/骨30で取引する/).closest('button')!;
    expect(tradeBtn).toBeDisabled();
    expect(screen.getByText(/不足/)).toBeInTheDocument();
  });

  it('リスクアイコンが表示される', () => {
    // Arrange & Act
    render(<EventChoices choices={choices} run={makeRun({ bE: 100 })} onChoose={mockOnChoose} />);

    // Assert
    const safeIcons = screen.getAllByText(/🟢/);
    expect(safeIcons.length).toBeGreaterThanOrEqual(1);
  });

  it('dangerous な選択肢に🔴が表示される', () => {
    // Arrange
    const dangerousChoices: EventChoice[] = [
      {
        label: '巣に突入する',
        description: '高リスク',
        effect: { type: 'stat_change', stat: 'atk', value: 15 },
        riskLevel: 'dangerous',
      },
    ];

    // Act
    render(<EventChoices choices={dangerousChoices} run={makeRun({ bE: 0 })} onChoose={mockOnChoose} />);

    // Assert
    expect(screen.getByText(/🔴/)).toBeInTheDocument();
  });

  describe('選んだ後の値', () => {
    const run = makeRun({ hp: 33, mhp: 80, atk: 12, def: 2, bE: 20 });
    const choiceButton = (label: string) => screen.getByText(label, { exact: false }).closest('button')!;
    const renderEvent = (id: string, over = run) => {
      const event = RANDOM_EVENTS.find(e => e.id === id)!;
      render(<EventChoices choices={event.choices} run={over} onChoose={mockOnChoose} />);
    };

    it('HP を払う選択肢に、払った後の HP と得る値が出る', () => {
      renderEvent('poison_swamp');
      expect(choiceButton('突っ切る')).toHaveTextContent('HP 33→13');
      expect(choiceButton('突っ切る')).toHaveTextContent('ATK 12→17');
      expect(choiceButton('毒を採取する')).toHaveTextContent('HP 33→23');
      expect(choiceButton('毒を採取する')).toHaveTextContent('🦴 20→35');
    });

    it('回復は、最大HPで止まった後の値が出る', () => {
      renderEvent('poison_swamp', { ...run, hp: 75 });
      expect(choiceButton('迂回して')).toHaveTextContent('HP 75→80');
    });

    it('満タンのときも、回復しても変わらないことが分かる', () => {
      renderEvent('starry_night', { ...run, hp: 80 });
      expect(choiceButton('瞑想する')).toHaveTextContent('HP 80→80');
    });

    it('ランダムな進化の結果は、先に見せない', () => {
      renderEvent('starry_night');
      expect(choiceButton('星に願い')).not.toHaveTextContent('→ATK');
      expect(choiceButton('星に願い')).not.toHaveTextContent(/\d→\d/);
    });
  });
});
