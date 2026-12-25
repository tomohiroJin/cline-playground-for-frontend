import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import KeysAndArmsGame from './KeysAndArmsGame';
import { createInputHandler } from '../application/input';

let mockInput = createInputHandler();

jest.mock('./engine', () => ({
  createEngine: () => ({
    start: jest.fn(),
    stop: jest.fn(),
    resize: jest.fn(),
    handleKeyDown: mockInput.handleKeyDown,
    handleKeyUp: mockInput.handleKeyUp,
    releaseAllKeys: mockInput.releaseAll,
  }),
}));

/** 押しているキーの一覧 */
const heldKeys = () => Object.keys(mockInput.kd).filter(key => mockInput.kd[key]);

/** キーを押し、ブラウザの既定の動きが止められたかを返す */
const pressKey = (target: Element, key: string) => !fireEvent.keyDown(target, { key });

describe('KeysAndArmsGame の入力', () => {
  beforeEach(() => {
    mockInput = createInputHandler();
  });

  describe('画面のボタン', () => {
    it('押したまま外へ出たら、離した扱いにする', () => {
      render(<KeysAndArmsGame />);
      const act = screen.getByText('ACT');
      fireEvent.mouseDown(act);
      expect(heldKeys()).toEqual(['z']);
      fireEvent.mouseLeave(act);
      expect(heldKeys()).toEqual([]);
    });

    it('タッチが中断されたら、離した扱いにする', () => {
      render(<KeysAndArmsGame />);
      const act = screen.getByText('ACT');
      fireEvent.touchStart(act);
      fireEvent.touchCancel(act);
      expect(heldKeys()).toEqual([]);
    });

    it('押していないボタンの上をマウスが通っても、キーボードで押しているキーを離さない', () => {
      render(<KeysAndArmsGame />);
      pressKey(document.body, 'z');
      fireEvent.mouseLeave(screen.getByText('ACT'));
      expect(heldKeys()).toEqual(['z']);
    });

    it.each([' ', 'Enter'])('Tab で選んで "%s" を押すと、そのボタンが動き、開始のキーにはならない', key => {
      render(<KeysAndArmsGame />);
      const up = screen.getByText('▲');
      pressKey(up, key);
      expect(heldKeys()).toEqual(['arrowup']);
      fireEvent.keyUp(up, { key });
      expect(heldKeys()).toEqual([]);
    });

    it('マウスで押しても選ばれた状態にせず、次の Space をゲームの操作に使えるようにする', () => {
      render(<KeysAndArmsGame />);
      // 既定の動きを止めると、ボタンにフォーカスが移らない
      expect(fireEvent.mouseDown(screen.getByText('ACT'))).toBe(false);
    });
  });

  describe('ゲームの外のボタン', () => {
    it('選んでいるときの Space と Enter は、そのボタンに任せる', () => {
      render(
        <>
          <button>ホーム</button>
          <KeysAndArmsGame />
        </>
      );
      const home = screen.getByText('ホーム');
      expect(pressKey(home, ' ')).toBe(false);
      expect(pressKey(home, 'Enter')).toBe(false);
      expect(heldKeys()).toEqual([]);
      expect(pressKey(home, 'ArrowUp')).toBe(true);
      expect(heldKeys()).toEqual(['arrowup']);
    });
  });

  it('何も選んでいないときの Space は、ゲームが受け取る', () => {
    render(<KeysAndArmsGame />);
    expect(pressKey(document.body, ' ')).toBe(true);
    expect(heldKeys()).toEqual([' ']);
  });

  it('窓の選択が外れたら、押していたキーを全て離した扱いにする', () => {
    render(<KeysAndArmsGame />);
    pressKey(document.body, 'z');
    pressKey(document.body, 'ArrowLeft');
    fireEvent.blur(window);
    expect(heldKeys()).toEqual([]);
  });
});
