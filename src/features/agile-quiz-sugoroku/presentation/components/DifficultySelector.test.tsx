import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { DifficultySelector } from './DifficultySelector';

describe('DifficultySelector', () => {
  it('4つの難易度ボタンが表示される', () => {
    render(<DifficultySelector value="normal" onChange={jest.fn()} />);
    expect(screen.getByText('Easy')).toBeInTheDocument();
    expect(screen.getByText('Normal')).toBeInTheDocument();
    expect(screen.getByText('Hard')).toBeInTheDocument();
    expect(screen.getByText('Extreme')).toBeInTheDocument();
  });

  it('ボタンクリックでonChangeが呼ばれる', () => {
    const onChange = jest.fn();
    render(<DifficultySelector value="normal" onChange={onChange} />);
    fireEvent.click(screen.getByText('Hard'));
    expect(onChange).toHaveBeenCalledWith('hard');
  });

  it('選択中の難易度の説明が表示される', () => {
    render(<DifficultySelector value="easy" onChange={jest.fn()} />);
    expect(screen.getByText(/初心者向け/)).toBeInTheDocument();
  });
});
