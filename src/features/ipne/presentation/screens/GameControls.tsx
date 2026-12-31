/**
 * ゲームコントロールコンポーネント
 * D-pad、攻撃ボタン、キーボード入力処理、連続移動ロジック
 */
import React, { useEffect, useCallback, useRef } from 'react';
import {
  ControlsContainer,
  DPadContainer,
  DPadButton,
  AttackButton,
} from '../IpnePage.styles';
import { ActionButtons } from './ActionButtons';
import { canUseSkill } from '../../domain/services/skill-service';
import { Direction, DirectionValue } from '../../domain/types/world';
import { Player } from '../../domain/types/player';
import { ClockProvider } from '../../domain/ports/clock-provider';
import { DebugState } from '../../infrastructure/debug/debug-service';
import {
  MovementState,
  getDirectionFromKey,
  startMovement,
  stopMovement,
  updateMovement,
  getEffectiveMoveInterval,
  INITIAL_MOVEMENT_STATE,
  DEFAULT_MOVEMENT_CONFIG,
} from '../../domain/services/movement-service';

/** GameControls の Props 定義 */
export interface GameControlsProps {
  player: Player;
  debugState: DebugState;
  onMove: (direction: (typeof Direction)[keyof typeof Direction]) => void;
  onTurn: (direction: (typeof Direction)[keyof typeof Direction]) => void;
  onAttack: () => void;
  onDash: (direction?: DirectionValue) => void;
  onSkill: () => void;
  isDashReady: boolean;
  onMapToggle: () => void;
  onHelpToggle: () => void;
  onPauseToggle: () => void;
  isPaused: boolean;
  clock: ClockProvider;
  onDebugToggle: (option: keyof Omit<DebugState, 'enabled'>) => void;
  isDying: boolean;
  isAttackReady: boolean;
  /** 移動状態への参照（Canvas描画useEffectと共有） */
  movementStateRef: React.MutableRefObject<MovementState>;
  /** 操作ボタンの並びの ref（小地図の置き場所を決めるのに使う） */
  containerRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * ゲームコントロールコンポーネント
 * キーボード入力、D-padボタン、攻撃ボタンを管理
 */
export const GameControls: React.FC<GameControlsProps> = ({
  player,
  debugState,
  onMove,
  onTurn,
  onAttack,
  onDash,
  onSkill,
  isDashReady,
  onMapToggle,
  onHelpToggle,
  onPauseToggle,
  isPaused,
  clock,
  onDebugToggle,
  isDying,
  isAttackReady,
  movementStateRef,
  containerRef,
}) => {
  const animationFrameRef = useRef<number | null>(null);
  const attackHoldRef = useRef(false);
  /** デバッグ中に、Shift だけが押されているか（Shift との組み合わせはデバッグ用のキーに使う） */
  const isShiftAloneRef = useRef(false);

  const setAttackHold = useCallback((isHolding: boolean) => {
    attackHoldRef.current = isHolding;
    if (isHolding) {
      movementStateRef.current = INITIAL_MOVEMENT_STATE;
    }
  }, [movementStateRef]);

  /** 押している方向へ回避する。続けて歩き出すのは、回避から1歩分の時間が経ってから */
  const dash = useCallback(() => {
    if (isDying) return;
    const { activeDirection } = movementStateRef.current;
    onDash(activeDirection ?? undefined);
    movementStateRef.current = { ...movementStateRef.current, lastMoveTime: clock.now() };
  }, [onDash, isDying, clock, movementStateRef]);

  const triggerSkill = useCallback(() => {
    if (!isDying) onSkill();
  }, [onSkill, isDying]);

  // 止まった時点の押しっぱなしを、再開後に持ち越さない
  useEffect(() => {
    if (!isPaused) return;
    attackHoldRef.current = false;
    movementStateRef.current = INITIAL_MOVEMENT_STATE;
  }, [isPaused, movementStateRef]);

  // 連続移動のアニメーションループ
  useEffect(() => {
    const tick = () => {
      const currentTime = clock.now();

      // プレイヤーの移動速度を考慮した移動間隔を計算
      const effectiveMoveInterval = getEffectiveMoveInterval(
        player,
        DEFAULT_MOVEMENT_CONFIG.moveInterval,
        currentTime
      );
      const effectiveConfig = {
        ...DEFAULT_MOVEMENT_CONFIG,
        moveInterval: effectiveMoveInterval,
      };

      const { shouldMove, newState } = updateMovement(
        movementStateRef.current,
        currentTime,
        effectiveConfig
      );

      movementStateRef.current = newState;

      if (shouldMove && newState.activeDirection && !attackHoldRef.current && !isDying && !isPaused) {
        onMove(newState.activeDirection);
      }

      animationFrameRef.current = requestAnimationFrame(tick);
    };

    animationFrameRef.current = requestAnimationFrame(tick);

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [onMove, player, isDying, isPaused, clock, movementStateRef]);

  // キーボード入力
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // DYING 状態中は入力無効化
      if (isDying) return;

      const key = e.key.toLowerCase();

      // 一時停止（Escキー。開いている画面があれば閉じる）
      if (key === 'escape') {
        e.preventDefault();
        if (!e.repeat) onPauseToggle();
        return;
      }

      // ヘルプ切替（Hキー）
      if (key === 'h') {
        e.preventDefault();
        onHelpToggle();
        return;
      }

      // 止まっている間は、手前の画面のボタンにキーを渡す
      if (isPaused) return;

      // 攻撃（Spaceキー）
      if (key === ' ' || key === 'space') {
        e.preventDefault();
        setAttackHold(true);
        onAttack();
        return;
      }

      // 回避（Shift キー。Q でも出せる）
      if (key === 'shift' || key === 'q') {
        e.preventDefault();
        if (e.repeat) return;
        if (key === 'shift' && debugState.enabled) isShiftAloneRef.current = true;
        else dash();
        return;
      }
      isShiftAloneRef.current = false;

      // 職業技（E キー）
      if (key === 'e') {
        e.preventDefault();
        if (!e.repeat) triggerSkill();
        return;
      }

      // マップ切替（Mキー）
      if (key === 'm') {
        e.preventDefault();
        onMapToggle();
        return;
      }

      // デバッグモード時のキー（Shift + キーで操作、移動キーと競合しない）
      if (debugState.enabled && e.shiftKey) {
        if (key === 'd') {
          e.preventDefault();
          onDebugToggle('showPanel');
          return;
        } else if (key === 'f') {
          e.preventDefault();
          onDebugToggle('showFullMap');
          return;
        } else if (key === 'c') {
          e.preventDefault();
          onDebugToggle('showCoordinates');
          return;
        } else if (key === 'p') {
          e.preventDefault();
          onDebugToggle('showPath');
          return;
        }
      }

      // 移動キーの場合、連続移動状態を開始
      const direction = getDirectionFromKey(e.key);
      if (direction) {
        e.preventDefault();
        if (attackHoldRef.current) {
          onTurn(direction);
          return;
        }
        const currentTime = clock.now();

        // 最初の1マス目は即座に移動
        if (movementStateRef.current.activeDirection !== direction) {
          onMove(direction);
        }

        movementStateRef.current = startMovement(
          movementStateRef.current,
          direction,
          currentTime
        );
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === ' ' || key === 'space') {
        setAttackHold(false);
        return;
      }
      if (key === 'shift') {
        if (isShiftAloneRef.current && !isPaused) dash();
        isShiftAloneRef.current = false;
        return;
      }
      // 移動キーの場合、連続移動状態を停止
      const direction = getDirectionFromKey(e.key);
      if (direction) {
        movementStateRef.current = stopMovement(movementStateRef.current, direction);
      }
    };

    // フォーカス喪失時にすべてのキー状態をリセット
    const handleBlur = () => {
      movementStateRef.current = INITIAL_MOVEMENT_STATE;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [onMove, onTurn, onAttack, onMapToggle, onHelpToggle, onPauseToggle, isPaused, clock, debugState.enabled, onDebugToggle, setAttackHold, isDying, movementStateRef, dash, triggerSkill]);

  // D-pad押下開始時のハンドラー
  const handleDPadPointerDown = useCallback(
    (direction: DirectionValue) => {
      // DYING 状態中は入力無効化
      if (isDying) return;
      const currentTime = clock.now();
      if (attackHoldRef.current) {
        onTurn(direction);
        return;
      }
      // 最初の1マス目は即座に移動
      onMove(direction);
      // 連続移動状態を開始
      movementStateRef.current = startMovement(
        movementStateRef.current,
        direction,
        currentTime
      );
    },
    [onMove, onTurn, isDying, clock, movementStateRef]
  );

  // D-pad離し時のハンドラー
  const handleDPadPointerUp = useCallback((direction: DirectionValue) => {
    movementStateRef.current = stopMovement(movementStateRef.current, direction);
  }, [movementStateRef]);

  return (
    <ControlsContainer ref={containerRef}>
      <DPadContainer>
        <DPadButton
          $direction="up"
          onPointerDown={e => {
            e.preventDefault();
            handleDPadPointerDown(Direction.UP);
          }}
          onPointerUp={() => handleDPadPointerUp(Direction.UP)}
          onPointerLeave={() => handleDPadPointerUp(Direction.UP)}
          onPointerCancel={() => handleDPadPointerUp(Direction.UP)}
          aria-label="上に移動"
        >
          ▲
        </DPadButton>
        <DPadButton
          $direction="left"
          onPointerDown={e => {
            e.preventDefault();
            handleDPadPointerDown(Direction.LEFT);
          }}
          onPointerUp={() => handleDPadPointerUp(Direction.LEFT)}
          onPointerLeave={() => handleDPadPointerUp(Direction.LEFT)}
          onPointerCancel={() => handleDPadPointerUp(Direction.LEFT)}
          aria-label="左に移動"
        >
          ◀
        </DPadButton>
        <AttackButton
          onPointerDown={e => {
            e.preventDefault();
            setAttackHold(true);
            if (isAttackReady) onAttack();
          }}
          onPointerUp={() => setAttackHold(false)}
          onPointerLeave={() => setAttackHold(false)}
          onPointerCancel={() => setAttackHold(false)}
          $ready={isAttackReady}
          aria-label="攻撃"
        >
          ATK
        </AttackButton>
        <DPadButton
          $direction="right"
          onPointerDown={e => {
            e.preventDefault();
            handleDPadPointerDown(Direction.RIGHT);
          }}
          onPointerUp={() => handleDPadPointerUp(Direction.RIGHT)}
          onPointerLeave={() => handleDPadPointerUp(Direction.RIGHT)}
          onPointerCancel={() => handleDPadPointerUp(Direction.RIGHT)}
          aria-label="右に移動"
        >
          ▶
        </DPadButton>
        <DPadButton
          $direction="down"
          onPointerDown={e => {
            e.preventDefault();
            handleDPadPointerDown(Direction.DOWN);
          }}
          onPointerUp={() => handleDPadPointerUp(Direction.DOWN)}
          onPointerLeave={() => handleDPadPointerUp(Direction.DOWN)}
          onPointerCancel={() => handleDPadPointerUp(Direction.DOWN)}
          aria-label="下に移動"
        >
          ▼
        </DPadButton>
      </DPadContainer>
      <ActionButtons isDashReady={isDashReady} isSkillReady={canUseSkill(player)} onDash={dash} onSkill={triggerSkill} />
    </ControlsContainer>
  );
};
