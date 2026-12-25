// コントローラーUIのテスト

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ChevronLeftIcon, ChevronRightIcon, CrosshairIcon } from './ControllerIcons';
import { GameController } from './GameController';

describe('ControllerIcons', () => {
  describe('ChevronLeftIcon', () => {
    it('SVG要素をレンダリングする', () => {
      const { container } = render(<ChevronLeftIcon />);
      const svg = container.querySelector('svg');
      expect(svg).toBeInTheDocument();
    });

    it('左向きシェブロンのpolylineを含む', () => {
      const { container } = render(<ChevronLeftIcon />);
      const polyline = container.querySelector('polyline');
      expect(polyline).toBeInTheDocument();
      expect(polyline?.getAttribute('points')).toBe('15,18 9,12 15,6');
    });
  });

  describe('ChevronRightIcon', () => {
    it('SVG要素をレンダリングする', () => {
      const { container } = render(<ChevronRightIcon />);
      const svg = container.querySelector('svg');
      expect(svg).toBeInTheDocument();
    });

    it('右向きシェブロンのpolylineを含む', () => {
      const { container } = render(<ChevronRightIcon />);
      const polyline = container.querySelector('polyline');
      expect(polyline).toBeInTheDocument();
      expect(polyline?.getAttribute('points')).toBe('9,6 15,12 9,18');
    });
  });

  describe('CrosshairIcon', () => {
    it('SVG要素をレンダリングする', () => {
      const { container } = render(<CrosshairIcon />);
      const svg = container.querySelector('svg');
      expect(svg).toBeInTheDocument();
    });

    it('照準の円を含む', () => {
      const { container } = render(<CrosshairIcon />);
      const circle = container.querySelector('circle');
      expect(circle).toBeInTheDocument();
    });

    it('十字線を含む（4本のline要素）', () => {
      const { container } = render(<CrosshairIcon />);
      const lines = container.querySelectorAll('line');
      expect(lines).toHaveLength(4);
    });
  });
});

describe('GameController', () => {
  const mockPress = jest.fn();
  const mockRelease = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('3つのボタンをレンダリングする', () => {
    render(
      <GameController onPress={mockPress} onRelease={mockRelease} />
    );
    expect(screen.getByLabelText('左に移動')).toBeInTheDocument();
    expect(screen.getByLabelText('射撃')).toBeInTheDocument();
    expect(screen.getByLabelText('右に移動')).toBeInTheDocument();
  });

  it('左ボタンクリックでonMoveLeftが呼ばれる', () => {
    render(
      <GameController onPress={mockPress} onRelease={mockRelease} />
    );
    fireEvent.click(screen.getByLabelText('左に移動'));
    expect(mockPress.mock.calls).toEqual([['left']]);
    expect(mockRelease.mock.calls).toEqual([['left']]);
  });

  it('右ボタンクリックでonMoveRightが呼ばれる', () => {
    render(
      <GameController onPress={mockPress} onRelease={mockRelease} />
    );
    fireEvent.click(screen.getByLabelText('右に移動'));
    expect(mockPress.mock.calls).toEqual([['right']]);
  });

  it('射撃ボタンクリックでonFireが呼ばれる', () => {
    render(
      <GameController onPress={mockPress} onRelease={mockRelease} />
    );
    fireEvent.click(screen.getByLabelText('射撃'));
    expect(mockPress.mock.calls).toEqual([['fire']]);
  });

  it('SVGアイコンを使用している（テキスト記号ではない）', () => {
    render(
      <GameController onPress={mockPress} onRelease={mockRelease} />
    );
    // 矢印テキストや絵文字が含まれないことを確認
    expect(screen.queryByText('←')).not.toBeInTheDocument();
    expect(screen.queryByText('→')).not.toBeInTheDocument();
    expect(screen.queryByText('🎯')).not.toBeInTheDocument();
  });

  it('指で押すと押し始め、離すと押し終わりを伝え、続く click では二重に動かない', () => {
    render(<GameController onPress={mockPress} onRelease={mockRelease} />);
    const button = screen.getByLabelText('右に移動');
    fireEvent.pointerDown(button);
    expect(mockPress.mock.calls).toEqual([['right']]);
    expect(mockRelease).not.toHaveBeenCalled();
    fireEvent.pointerUp(button);
    expect(mockRelease).toHaveBeenCalledWith('right');
    fireEvent.click(button, { detail: 1 });
    expect(mockPress).toHaveBeenCalledTimes(1);
  });
});
