import React, { useRef, useEffect, useCallback } from 'react';
import { createEngine, Engine } from './engine';
import {
  Shell,
  ShellHeader,
  Label,
  Bezel,
  Canvas,
  ButtonRow,
  DPad,
  DPadRow,
  DPadSpacer,
  DirButton,
  ActButton,
  PauseButton,
  RstButton,
  InfoText,
  PageWrap,
} from './KeysAndArmsGame.styles';

/** 選んでいるボタンを押すキー */
const isPressKey = (key: string): boolean => key === ' ' || key === 'Enter';

/** ボタンなど、Space や Enter を自分で使う要素か */
const usesPressKey = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('button, a, input, select, textarea') !== null;

/**
 * KEYS & ARMS ゲームの React ラッパーコンポーネント。
 * Canvas にゲームエンジンを接続し、キーボード・タッチ入力を中継する。
 */
const KeysAndArmsGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  /** 画面のボタンで押しているキー */
  const pressedKeys = useRef(new Set<string>());

  // エンジン起動・停止
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;

    const engine = createEngine(cv);
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.stop();
      engineRef.current = null;
    };
  }, []);

  // リサイズ
  useEffect(() => {
    const onResize = () => engineRef.current?.resize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // キーボードイベント
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // ボタンを選んでいるときの Space と Enter は、そのボタンに任せる
      if (isPressKey(e.key) && usesPressKey(e.target)) return;
      engineRef.current?.handleKeyDown(e.key);
      // ゲーム操作キーのデフォルト動作を抑制
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'z', 'Z', 'Escape', 'Enter', 'p', 'P'].includes(
          e.key
        )
      ) {
        e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.handleKeyUp(e.key);
    };
    // 窓の選択が外れると keyup が届かないので、全て離した扱いにする
    const onBlur = () => {
      pressedKeys.current.clear();
      engineRef.current?.releaseAllKeys();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // 仮想ボタンのタッチ/マウスハンドラ
  const handleButtonDown = useCallback((key: string) => {
    pressedKeys.current.add(key);
    engineRef.current?.handleKeyDown(key);
  }, []);

  const handleButtonUp = useCallback((key: string) => {
    // このボタンで押していなければ、キーボードで押しているキーを離さない
    if (!pressedKeys.current.delete(key)) return;
    engineRef.current?.handleKeyUp(key);
  }, []);

  // 仮想ボタン共通 props 生成
  const btnProps = useCallback(
    (key: string) => ({
      onTouchStart: (e: React.TouchEvent) => {
        e.preventDefault();
        handleButtonDown(key);
      },
      onTouchEnd: (e: React.TouchEvent) => {
        e.preventDefault();
        handleButtonUp(key);
      },
      onTouchCancel: () => handleButtonUp(key),
      onMouseDown: (e: React.MouseEvent) => {
        // フォーカスを移さず、次の Space や Enter をゲームの操作に使えるようにする
        e.preventDefault();
        handleButtonDown(key);
      },
      onMouseUp: () => handleButtonUp(key),
      onMouseLeave: () => handleButtonUp(key),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (!isPressKey(e.key)) return;
        e.preventDefault();
        if (!e.repeat) handleButtonDown(key);
      },
      onKeyUp: (e: React.KeyboardEvent) => {
        if (isPressKey(e.key)) handleButtonUp(key);
      },
      onBlur: () => handleButtonUp(key),
    }),
    [handleButtonDown, handleButtonUp]
  );

  return (
    <PageWrap>
      <Shell>
        <ShellHeader>
          <Label>&#9670; KEYS &amp; ARMS &#9670;</Label>
          <div style={{ display: 'flex', gap: '4px' }}>
            <PauseButton {...btnProps('p')}>PAUSE</PauseButton>
            <RstButton {...btnProps('Escape')}>RST</RstButton>
          </div>
        </ShellHeader>
        <Bezel>
          <Canvas ref={canvasRef} />
        </Bezel>
        <ButtonRow>
          <DPad>
            <DirButton {...btnProps('ArrowUp')}>&#9650;</DirButton>
            <DPadRow>
              <DirButton {...btnProps('ArrowLeft')}>&#9664;</DirButton>
              <DPadSpacer />
              <DirButton {...btnProps('ArrowRight')}>&#9654;</DirButton>
            </DPadRow>
            <DirButton {...btnProps('ArrowDown')}>&#9660;</DirButton>
          </DPad>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <ActButton {...btnProps('z')}>ACT</ActButton>
          </div>
        </ButtonRow>
      </Shell>
      <InfoText>D-PAD + ACT</InfoText>
    </PageWrap>
  );
};

export default KeysAndArmsGame;
