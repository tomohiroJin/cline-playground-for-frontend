/**
 * ゲームループフック
 * 200msごとに敵AI・接触・アイテム取得を更新する（一時停止中は更新しない）
 */
import { useEffect, useMemo } from 'react';
import { Player } from '../../domain/types/player';
import { Enemy } from '../../domain/types/enemy';
import { Item } from '../../domain/types/items';
import { StageConfig } from '../../domain/types/stage';
import { SurveyPoint } from '../../domain/types/survey';
import { Trap, Wall } from '../../domain/types/gimmicks';
import { GameMap, AutoMapState } from '../../domain/types/world';
import { ScreenState, ScreenStateValue, CombatState } from '../../domain/types/game-state';
import { tickGameState, TickGameStateResult } from '../../application/engine/tick-game-state';
import { updateMapClues } from '../../application/use-cases/map-clues';
import { calculateViewport, getViewportTiles } from '../services/viewport-service';
import { IdGenerator } from '../../domain/ports/id-generator';
import { ClockProvider } from '../../domain/ports/clock-provider';
import { MathRandomProvider } from '../../infrastructure/random/random-provider';
import { FloatingTextManager } from '../effects/floating-text';
import type { EffectEvent } from '../screens/GameModals';
import type { SurveyNotice } from '../screens/SurveyNotice';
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
  surveyPointsRef: React.MutableRefObject<SurveyPoint[]>;
}

/** ゲームループの状態更新関数群 */
interface GameLoopSetters {
  setMap: (map: GameMap) => void;
  setPlayer: (player: Player | ((prev: Player) => Player)) => void;
  setEnemies: (enemies: Enemy[] | ((prev: Enemy[]) => Enemy[])) => void;
  setItems: (items: Item[] | ((prev: Item[]) => Item[])) => void;
  setTraps: (traps: Trap[] | ((prev: Trap[]) => Trap[])) => void;
  setPendingLevelPoints: (points: number | ((prev: number) => number)) => void;
  setSurveyPoints: (points: SurveyPoint[]) => void;
  setSurveyNotice: React.Dispatch<React.SetStateAction<SurveyNotice | undefined>>;
  setCombatState: React.Dispatch<React.SetStateAction<CombatState>>;
  setMapState: React.Dispatch<React.SetStateAction<AutoMapState>>;
  setIsGameOver: React.Dispatch<React.SetStateAction<boolean>>;
  setScreen: React.Dispatch<React.SetStateAction<ScreenStateValue>>;
  onPlayerDeath: () => void;
  /** 1回の更新が終わるたびに呼ぶ */
  onTick: (result: TickGameStateResult, now: number) => void;
}

/**
 * ゲームループフック
 */
export function useGameLoop(
  screen: ScreenStateValue,
  refs: GameLoopRefs,
  setters: GameLoopSetters,
  effectQueueRef: React.MutableRefObject<EffectEvent[]> | undefined,
  stageConfig: StageConfig,
  floatingTextManagerRef: React.MutableRefObject<FloatingTextManager> | undefined,
  clock: ClockProvider,
  isPaused: boolean,
  idGenerator: IdGenerator,
) {
  const {
    mapRef, playerRef, enemiesRef, itemsRef,
    trapsRef, wallsRef, pendingLevelPointsRef, surveyPointsRef,
  } = refs;

  const {
    setMap, onTick, setPlayer, setEnemies, setItems, setTraps,
    setPendingLevelPoints, setCombatState, setMapState,
    setIsGameOver, setScreen, onPlayerDeath, setSurveyPoints, setSurveyNotice,
  } = setters;

  const randomProvider = useMemo(() => new MathRandomProvider(), []);

  const { dispatchTickEffects } = useEffectDispatcher(
    { mapRef, playerRef, effectQueueRef, floatingTextManagerRef, clock },
    { setCombatState, setMapState, setIsGameOver, setScreen, onPlayerDeath, setSurveyNotice },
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
        maxLevel: stageConfig.maxLevel,
        random: randomProvider,
        survey: { points: surveyPointsRef.current, stageConfig, idGenerator },
      });

      dispatchTickEffects(tickResult.effects);
      if (tickResult.map !== mapRef.current) setMap(tickResult.map);
      setPlayer(tickResult.player);
      setEnemies(tickResult.enemies);
      setItems(tickResult.items);
      setTraps(tickResult.traps);
      setPendingLevelPoints(tickResult.pendingLevelPoints);
      setSurveyPoints(tickResult.surveyPoints);

      const map = mapRef.current;
      const { player, items, enemies, surveyPoints } = tickResult;
      const { x, y, width, height } = calculateViewport(
        player, map[0]?.length ?? 0, map.length, undefined, getViewportTiles(window.innerWidth)
      );
      setMapState(prev => updateMapClues(prev, { x, y, width, height }, items, enemies, player.hasKey, surveyPoints));
      onTick(tickResult, currentTime);
    }, 200);

    return () => clearInterval(interval);
  }, [
    screen, dispatchTickEffects,
    enemiesRef, itemsRef, mapRef, pendingLevelPointsRef,
    playerRef, setEnemies, setItems, setPendingLevelPoints,
    setPlayer, setTraps, setMapState, trapsRef, wallsRef, stageConfig,
    surveyPointsRef, setSurveyPoints, idGenerator, setMap, onTick,
    randomProvider, clock, isPaused,
  ]);

  return { dispatchTickEffects };
}
