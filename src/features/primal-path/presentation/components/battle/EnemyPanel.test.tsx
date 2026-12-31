/**
 * EnemyPanel コンポーネントテスト
 * 敵の表示パネル（スプライト、HP、ステータス、ポップアップ）
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { EnemyPanel } from './EnemyPanel';
import type { Enemy } from '../../../domain/types/units';
import type { PopupEntry } from './use-battle-popups';

// Canvas のモック
HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
  clearRect: jest.fn(),
  fillRect: jest.fn(),
  fillStyle: '',
  strokeStyle: '',
  lineWidth: 0,
  beginPath: jest.fn(),
  arc: jest.fn(),
  fill: jest.fn(),
  stroke: jest.fn(),
  moveTo: jest.fn(),
  lineTo: jest.fn(),
  closePath: jest.fn(),
  save: jest.fn(),
  restore: jest.fn(),
  translate: jest.fn(),
  scale: jest.fn(),
  drawImage: jest.fn(),
  globalAlpha: 1,
  setTransform: jest.fn(),
})) as unknown as typeof HTMLCanvasElement.prototype.getContext;

describe('EnemyPanel', () => {
  const mockEnemy: Enemy = {
    n: 'スライム',
    hp: 80,
    mhp: 100,
    atk: 15,
    def: 5,
    bone: 10,
  };

  const defaultProps = {
    enemy: mockEnemy,
    boss: false,
    burn: 0,
    turn: 1,
    isHit: false,
    popups: [] as PopupEntry[],
  };

  it('精鋭の印と個性の説明が表示される', () => {
    render(<EnemyPanel {...defaultProps} enemy={{ ...mockEnemy, elite: true, trait: 'fireproof' }} />);
    expect(screen.getByText(/⭐精鋭 スライム/)).toBeInTheDocument();
    expect(screen.getByText(/耐火: 火傷が効かない/)).toBeInTheDocument();
  });

  describe('ボスの装甲', () => {
    const boss: Enemy = { ...mockEnemy, hp: 212, mhp: 212, boss: true, armor: 128 };

    it('装甲の残量と最大量が文字で読める', () => {
      render(<EnemyPanel {...defaultProps} boss enemy={boss} />);
      expect(screen.getByText('🛡️ 装甲 128/212')).toBeInTheDocument();
      expect(screen.getByText('212/212 (100%)')).toBeInTheDocument();
    });

    it('割れた後は、本体に通ることが分かる', () => {
      render(<EnemyPanel {...defaultProps} boss enemy={{ ...boss, armor: 0 }} />);
      expect(screen.getByText(/装甲なし/)).toBeInTheDocument();
    });

    it('雑魚には装甲を出さない', () => {
      render(<EnemyPanel {...defaultProps} />);
      expect(screen.queryByText(/装甲/)).not.toBeInTheDocument();
    });

    it('上限で止まったターンは、通った量に「上限」の印が付く', () => {
      render(<EnemyPanel {...defaultProps} boss enemy={boss} cappedDamage={84} />);
      expect(screen.getByText('上限 84')).toBeInTheDocument();
    });

    it('割れた瞬間の演出が出る', () => {
      render(<EnemyPanel {...defaultProps} boss enemy={{ ...boss, armor: 0 }} isArmorBroken />);
      expect(screen.getByText('装甲ブレイク！')).toBeInTheDocument();
    });
  });

  it('敵の名前が表示される', () => {
    // Arrange & Act
    render(<EnemyPanel {...defaultProps} />);

    // Assert
    expect(screen.getByText(/スライム/)).toBeInTheDocument();
  });

  it('敵のATK/DEF/骨が表示される', () => {
    // Arrange & Act
    render(<EnemyPanel {...defaultProps} />);

    // Assert
    expect(screen.getByText(/ATK 15/)).toBeInTheDocument();
    expect(screen.getByText(/DEF 5/)).toBeInTheDocument();
  });

  it('ボスの場合に👑が表示される', () => {
    // Arrange & Act
    render(<EnemyPanel {...defaultProps} boss={true} />);

    // Assert
    expect(screen.getByText(/👑/)).toBeInTheDocument();
  });

  it('HPが0以下で💀が表示される', () => {
    // Arrange
    const deadEnemy = { ...mockEnemy, hp: 0 };

    // Act
    render(<EnemyPanel {...defaultProps} enemy={deadEnemy} />);

    // Assert
    expect(screen.getByText(/💀/)).toBeInTheDocument();
  });

  it('火傷時に🔥が表示される', () => {
    // Arrange & Act
    render(<EnemyPanel {...defaultProps} burn={5} />);

    // Assert
    expect(screen.getByText('🔥')).toBeInTheDocument();
  });
});
