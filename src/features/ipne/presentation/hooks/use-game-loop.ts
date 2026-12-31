/**
 * ゲームループフック
 * 200msごとに敵AI・接触・アイテム取得を更新する（一時停止中は更新しない）
 */
import { useEffect, useMemo } from 'react';
import { Player } from '../../domain/types/player';
import { Enemy } from '../../domain/types/enemy';
import { Item } from '../../domain/types/items';
import { Trap, Wall } from '../../domain/types/gimmicks';
import { GameMap, AutoMapState } from '../../domain/types/world';
import { ScreenState, ScreenStateValue, CombatState } from '../../domain/types/game-state';
import { MAX_LEVEL } from '../../domain/services/progression-service';
import { tickGameState } from '../../application/engine/tick-game-state';
import { updateMapClues } from '../../application/use-cases/map-clues';
import { calculateViewport } from '../services/viewport-service';
import { ClockProvider } from '../../domain/ports/clock-provider';
import { MathRandomProvider } from '../../infrastructure/random/random-provider';
import { FloatingTextManager } from '../effects/floating-text';
import type { EffectEvent } from '../screens/GameModals';
import { useEffectDispatcher } from './use-effect-dispatcher';

/** ゲームループで使用するRef群 */
interface GameLoopRefs {
  mapRef: React.MutableRefObject<GameMap>;
  playerRef: React.MutableRefObject<Player>;
  enemiesRef: React.MutableRefObject<Enemy[]>;
  itemsRef: React.MutableRefObject<Item[]>;
  trapsRef: React.MutableRefObject<Trap[]>;
  wallsRef: React.MutableRefObject<Wall[]>;
  pendingLevelPointsRef: React.MutableRefObject<number>;
}

/** ゲームループの状態更新関数群 */
interface GameLoopSetters {
  setPlayer: (player: Player | ((prev: Player) => Player)) => void;
  setEnemies: (enemies: Enemy[] | ((prev: Enemy[]) => Enemy[])) => void;
  setItems: (items: Item[] | ((prev: Item[]) => Item[])) => void;
  setTraps: (traps: Trap[] | ((prev: Trap[]) => Trap[])) => void;
  setPendingLevelPoints: (points: number | ((prev: number) => number)) => void;
  setCombatState: React.Dispatch<React.SetStateAction<CombatState>>;
  setMapState: React.Dispatch<React.SetStateAction<AutoMapState>>;
  setIsGameOver: React.Dispatch<React.SetStateAction<boolean>>;
  setScreen: React.Dispatch<React.SetStateAction<ScreenStateValue>>;
  onPlayerDeath: () => void;
}

/**
 * ゲームループフック
 */
export function useGameLoop(
  screen: ScreenStateValue,
  refs: GameLoopRefs,
  setters: GameLoopSetters,
  effectQueueRef: React.MutableRefObject<EffectEvent[]> | undefined,
  stageMaxLevel: number | undefined,
  floatingTextManagerRef: React.MutableRefObject<FloatingTextManager> | undefined,
  clock: ClockProvider,
  isPaused: boolean,
) {
  const {
    mapRef, playerRef, enemiesRef, itemsRef,
    trapsRef, wallsRef, pendingLevelPointsRef,
  } = refs;

  const {
    setPlayer, setEnemies, setItems, setTraps,
    setPendingLevelPoints, setCombatState, setMapState,
    setIsGameOver, setScreen, onPlayerDeath,
  } = setters;

  const randomProvider = useMemo(() => new MathRandomProvider(), []);

  const { dispatchTickEffects } = useEffectDispatcher(
    { mapRef, playerRef, effectQueueRef, floatingTextManagerRef, clock },
    { setCombatState, setMapState, setIsGameOver, setScreen, onPlayerDeath },
  );

  useEffect(() => {
    if (screen !== ScreenState.GAME || isPaused) return;

    const interval = setInterval(() => {
      const currentTime = clock.now();
      const tickResult = tickGameState({
        map: mapRef.current,
        player: playerRef.current,
        enemies: enemiesRef.current,
        items: itemsRef.current,
        traps: trapsRef.current,
        walls: wallsRef.current,
        pendingLevelPoints: pendingLevelPointsRef.current,
        currentTime,
        maxLevel: stageMaxLevel ?? MAX_LEVEL,
        random: randomProvider,
      });

      dispatchTickEffects(tickResult.effects);
      setPlayer(tickResult.player);
      setEnemies(tickResult.enemies);
      setItems(tickResult.items);
      setTraps(tickResult.traps);
      setPendingLevelPoints(tickResult.pendingLevelPoints);

      const map = mapRef.current;
      const { player, items, enemies } = tickResult;
      const { x, y, width, height } = calculateViewport(player, map[0]?.length ?? 0, map.length);
      setMapState(prev => updateMapClues(prev, { x, y, width, height }, items, enemies, player.hasKey));
    }, 200);

    return () => clearInterval(interval);
  }, [
    screen, dispatchTickEffects,
    enemiesRef, itemsRef, mapRef, pendingLevelPointsRef,
    playerRef, setEnemies, setItems, setPendingLevelPoints,
    setPlayer, setTraps, setMapState, trapsRef, wallsRef, stageMaxLevel,
    randomProvider, clock, isPaused,
  ]);
}
