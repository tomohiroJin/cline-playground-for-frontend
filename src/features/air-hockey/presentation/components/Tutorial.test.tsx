/**
 * 遊び方のテスト
 */
import { render, screen, fireEvent } from '@testing-library/react';
import { Tutorial } from './Tutorial';

describe('Tutorial', () => {
  it('最初は出ないアイテムに印を付け、解放条件の見かたを案内する', () => {
    render(<Tutorial onComplete={jest.fn()} isHelp />);
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: '次へ' }));

    expect(screen.getByText(/🔒 は勝つと解放されます（条件はタイトル画面）/)).toBeInTheDocument();
    expect(screen.getAllByText(/^🔒 (Shield|Magnet|Big):/)).toHaveLength(3);
    expect(screen.queryByText(/^🔒 (Split|Speed|Hide):/)).not.toBeInTheDocument();
  });
});
