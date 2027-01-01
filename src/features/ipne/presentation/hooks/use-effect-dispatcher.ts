/**
 * エフェクトディスパッチフック
 * ゲームティックのエフェクトを音声・表示・フローティングテキストに変換する
 */
import { useCallback, useRef, useEffect } from 'react';
import { GameMap, AutoMapState } from '../../domain/types/world';
import { Player } from '../../domain/types/player';
import { ScreenState, ScreenStateValue, CombatState } from '../../domain/types/game-state';
import {
  TickDisplayEffect,
  TickSoundEffect,
  GameTickEffect,
} from '../../application/engine/tick-game-state';
import {
  playPlayerDamageSound,
  playItemPickupSound,
  playHealSound,
  playTrapTriggeredSound,
  playLevelUpSound,
  playDodgeSound,
  playKeyPickupSound,
  playTeleportSound,
  playDyingSound,
  playAlarmSound,
  playSurveyCompleteSound,
} from '../../infrastructure/audio/sound-effect';
import { addKnownRecord } from '../../infrastructure/storage/record-storage';
import { SurveyEvent } from '../../application/use-cases/resolve-survey';
import { ClockProvider } from '../../domain/ports/clock-provider';
import { EffectType } from '../effects/effect-types';
import { FloatingTextManager, FloatingTextType } from '../effects/floating-text';
import { EnemyType } from '../../domain/types/enemy';
import { SURVEY_NOTICE_MS } from '../screens/SurveyNotice';
import type { SurveyNotice } from '../screens/SurveyNotice';
import type { EffectEvent } from '../screens/GameModals';

/** エフェクトディスパッチに必要なRef群 */
export interface EffectDispatcherRefs {
  mapRef: React.MutableRefObject<GameMap>;
  playerRef: React.MutableRefObject<Player>;
  effectQueueRef?: React.MutableRefObject<EffectEvent[]>;
  floatingTextManagerRef?: React.MutableRefObject<FloatingTextManager>;
  clock: ClockProvider;
}

/** エフェクトディスパッチに必要なSetter群 */
export interface EffectDispatcherSetters {
  setCombatState: React.Dispatch<React.SetStateAction<CombatState>>;
  setMapState: React.Dispatch<React.SetStateAction<AutoMapState>>;
  setIsGameOver: React.Dispatch<React.SetStateAction<boolean>>;
  setScreen: React.Dispatch<React.SetStateAction<ScreenStateValue>>;
  setSurveyNotice: React.Dispatch<React.SetStateAction<SurveyNotice | undefined>>;
  /** 倒れた時点で、経過時間を止めて記録を残す */
  onPlayerDeath: () => void;
}

/**
 * ゲームティックエフェクトをディスパッチするフック
 */
export function useEffectDispatcher(
  refs: EffectDispatcherRefs,
  setters: EffectDispatcherSetters,
) {
  const { mapRef, playerRef, effectQueueRef, floatingTextManagerRef, clock } = refs;
  const { setCombatState, setMapState, setIsGameOver, setScreen, onPlayerDeath, setSurveyNotice } = setters;

  // 遅延ディスパッチ（GAME_OVER 演出など）の setTimeout を管理し、アンマウント時に解放する
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  const dispatchTickEffects = useCallback((effects: GameTickEffect[]) => {
    for (const effect of effects) {
      if (effect.kind === 'sound') {
        dispatchSoundEffect(
          effect, clock, playerRef, setCombatState,
          floatingTextManagerRef, effectQueueRef,
        );
      } else if (effect.kind === 'display') {
        dispatchDisplayEffect(
          effect, mapRef, setMapState, setIsGameOver, setScreen, onPlayerDeath, timersRef,
        );
      } else if (effect.kind === 'survey') {
        dispatchSurveyEffect(effect.event, clock.now(), setSurveyNotice, floatingTextManagerRef);
      }
    }
  }, [mapRef, playerRef, setCombatState, setIsGameOver, setMapState, setScreen, onPlayerDeath, setSurveyNotice, effectQueueRef, floatingTextManagerRef, clock]);

  return { dispatchTickEffects };
}

/** 音声エフェクトのディスパッチ */
function dispatchSoundEffect(
  effect: GameTickEffect & { kind: 'sound' },
  clock: ClockProvider,
  playerRef: React.MutableRefObject<Player>,
  setCombatState: React.Dispatch<React.SetStateAction<CombatState>>,
  floatingTextManagerRef?: React.MutableRefObject<FloatingTextManager>,
  effectQueueRef?: React.MutableRefObject<EffectEvent[]>,
) {
  switch (effect.type) {
    case TickSoundEffect.PLAYER_DAMAGE: {
      const now = clock.now();
      setCombatState(prev => ({ ...prev, lastDamageAt: now }));
      playPlayerDamageSound();
      if (floatingTextManagerRef && effect.damage) {
        floatingTextManagerRef.current.addText(
          `${effect.damage}`,
          playerRef.current.x,
          playerRef.current.y,
          FloatingTextType.PLAYER_DAMAGE,
          now,
        );
      }
      if (effectQueueRef) {
        const enemyType = effect.enemyType;
        const variant = (
          enemyType === EnemyType.BOSS ||
          enemyType === EnemyType.MINI_BOSS ||
          enemyType === EnemyType.MEGA_BOSS
        ) ? 'boss' : (
          enemyType === EnemyType.RANGED ? 'ranged' : 'melee'
        );
        effectQueueRef.current.push({
          type: EffectType.ENEMY_ATTACK,
          x: playerRef.current.x,
          y: playerRef.current.y,
          variant,
        } as EffectEvent);
      }
      break;
    }
    case TickSoundEffect.ITEM_PICKUP:
      playItemPickupSound();
      if (effectQueueRef) {
        effectQueueRef.current.push({
          type: EffectType.ITEM_PICKUP,
          x: playerRef.current.x,
          y: playerRef.current.y,
          itemType: effect.itemType,
        });
      }
      break;
    case TickSoundEffect.HEAL:
      playHealSound();
      if (floatingTextManagerRef) {
        floatingTextManagerRef.current.addText(
          '+HP',
          playerRef.current.x,
          playerRef.current.y,
          FloatingTextType.HEAL,
          clock.now(),
        );
      }
      if (effectQueueRef) {
        effectQueueRef.current.push({
          type: EffectType.ITEM_PICKUP,
          x: playerRef.current.x,
          y: playerRef.current.y,
          itemType: effect.itemType,
        });
      }
      break;
    case TickSoundEffect.TRAP_TRIGGERED:
      playTrapTriggeredSound();
      if (effectQueueRef) {
        effectQueueRef.current.push({
          type: EffectType.TRAP_DAMAGE,
          x: playerRef.current.x,
          y: playerRef.current.y,
        });
      }
      break;
    case TickSoundEffect.LEVEL_UP:
      playLevelUpSound();
      if (effectQueueRef) {
        effectQueueRef.current.push({
          type: EffectType.LEVEL_UP,
          x: playerRef.current.x,
          y: playerRef.current.y,
        });
      }
      break;
    case TickSoundEffect.DODGE:
      playDodgeSound();
      break;
    case TickSoundEffect.KEY_PICKUP:
      playKeyPickupSound();
      if (floatingTextManagerRef) {
        floatingTextManagerRef.current.addText(
          'KEY GET!',
          playerRef.current.x,
          playerRef.current.y,
          FloatingTextType.INFO,
          clock.now(),
        );
      }
      break;
    case TickSoundEffect.TELEPORT:
      playTeleportSound();
      if (effectQueueRef) {
        effectQueueRef.current.push({
          type: EffectType.TRAP_TELEPORT,
          x: playerRef.current.x,
          y: playerRef.current.y,
        });
      }
      break;
    case TickSoundEffect.DYING:
      playDyingSound();
      break;
    default:
      break;
  }
}

/** 調査の警報と完了の知らせ */
function dispatchSurveyEffect(
  event: SurveyEvent,
  now: number,
  setSurveyNotice: React.Dispatch<React.SetStateAction<SurveyNotice | undefined>>,
  floatingTextManagerRef?: React.MutableRefObject<FloatingTextManager>,
) {
  const { x, y } = event.point;
  if (event.type === 'alarm') {
    playAlarmSound();
    floatingTextManagerRef?.current.addText('警報！', x, y - 0.5, FloatingTextType.PLAYER_DAMAGE, now);
    return;
  }
  if (event.type === 'decoy') {
    playAlarmSound();
    floatingTextManagerRef?.current.addText('まねた光だ！', x, y - 0.5, FloatingTextType.PLAYER_DAMAGE, now);
    return;
  }
  playSurveyCompleteSound();
  floatingTextManagerRef?.current.addText('調査完了', x, y - 0.5, FloatingTextType.INFO, now);
  const { recordId, isStageComplete } = event;
  if (recordId !== undefined) addKnownRecord(recordId);
  setSurveyNotice({ recordId, isStageComplete, until: now + SURVEY_NOTICE_MS });
}

/** 表示エフェクトのディスパッチ */
function dispatchDisplayEffect(
  effect: GameTickEffect & { kind: 'display' },
  mapRef: React.MutableRefObject<GameMap>,
  setMapState: React.Dispatch<React.SetStateAction<AutoMapState>>,
  setIsGameOver: React.Dispatch<React.SetStateAction<boolean>>,
  setScreen: React.Dispatch<React.SetStateAction<ScreenStateValue>>,
  onPlayerDeath: () => void,
  timersRef: React.MutableRefObject<ReturnType<typeof setTimeout>[]>,
) {
  switch (effect.type) {
    case TickDisplayEffect.MAP_REVEALED: {
      const fullExploration = mapRef.current.map(row => row.map(() => 1 as const));
      setMapState(prev => ({ ...prev, exploration: fullExploration }));
      break;
    }
    case TickDisplayEffect.GAME_OVER: {
      // 死亡アニメーション状態に遷移（1.5秒後にゲームオーバー画面へ）。
      // タイマーは ref に登録し、アンマウント時に解放して未マウントへの setState を防ぐ。
      onPlayerDeath();
      setScreen(ScreenState.DYING);
      const timer = setTimeout(() => {
        setIsGameOver(true);
        setScreen(ScreenState.GAME_OVER);
      }, 1500);
      timersRef.current.push(timer);
      break;
    }
    default:
      break;
  }
}
