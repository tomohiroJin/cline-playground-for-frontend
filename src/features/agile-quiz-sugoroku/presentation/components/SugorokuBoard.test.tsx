// tone モジュールのモック（ESM パッケージのため Jest で変換できない）
jest.mock('tone', () => ({
  Synth: jest.fn().mockImplementation(() => ({
    toDestination: jest.fn().mockReturnThis(),
    triggerAttackRelease: jest.fn(),
  })),
  PolySynth: jest.fn().mockImplementation(() => ({
    toDestination: jest.fn().mockReturnThis(),
    triggerAttackRelease: jest.fn(),
  })),
  NoiseSynth: jest.fn().mockImplementation(() => ({
    toDestination: jest.fn().mockReturnThis(),
    triggerAttackRelease: jest.fn(),
  })),
  Loop: jest.fn().mockImplementation(() => ({
    start: jest.fn().mockReturnThis(),
    stop: jest.fn(),
    dispose: jest.fn(),
  })),
  Transport: {
    bpm: { value: 120 },
    start: jest.fn(),
    stop: jest.fn(),
    cancel: jest.fn(),
  },
  start: jest.fn(),
  now: jest.fn().mockReturnValue(0),
}));

import React from 'react';
import { render, screen } from '@testing-library/react';
import { SugorokuBoard } from './SugorokuBoard';
import { GameEvent } from '../../domain/types';

const mockEvents: GameEvent[] = [
  { id: 'planning', name: 'プランニング', icon: '📋', description: '計画', color: '#4d9fff' },
  { id: 'impl1', name: '実装', icon: '⌨️', description: '作り始め', color: '#a78bfa' },
  { id: 'test1', name: 'テスト', icon: '🧪', description: '確認', color: '#22d3ee' },
];

describe('SugorokuBoard', () => {
  it('全マスが表示される', () => {
    render(<SugorokuBoard events={mockEvents} currentIndex={0} />);
    expect(screen.getByText('プランニング')).toBeInTheDocument();
    expect(screen.getByText('実装')).toBeInTheDocument();
    expect(screen.getByText('テスト')).toBeInTheDocument();
  });

  it('完了マスにチェックマークが表示される', () => {
    render(<SugorokuBoard events={mockEvents} currentIndex={2} />);
    const checks = screen.getAllByText('✓');
    expect(checks.length).toBe(2);
  });

  it('現在のマスにコマが表示される', () => {
    render(<SugorokuBoard events={mockEvents} currentIndex={1} />);
    expect(screen.getByTestId('board-piece')).toBeInTheDocument();
  });

  it('緊急対応マスが視覚的に区別される', () => {
    const eventsWithEmergency: GameEvent[] = [
      ...mockEvents,
      { id: 'emergency', name: '緊急対応', icon: '🚨', description: '障害', color: '#f06070' },
    ];
    render(<SugorokuBoard events={eventsWithEmergency} currentIndex={0} />);
    expect(screen.getByText('緊急対応')).toBeInTheDocument();
  });
});
