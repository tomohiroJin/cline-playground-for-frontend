/**
 * ボス戦の最中かどうかを返すフック
 */
import { useEffect, useRef, useState } from 'react';
import { Enemy } from '../../domain/types/enemy';
import { ScreenState, ScreenStateValue } from '../../domain/types/game-state';
import { Position } from '../../domain/types/world';
import { updateEngagedBosses } from '../effects/boss-effects';

export function useBossBattle(screen: ScreenStateValue, enemies: Enemy[], player: Position): boolean {
  const engagedIdsRef = useRef<string[]>([]);
  const [isBossBattle, setIsBossBattle] = useState(false);

  useEffect(() => {
    // 敵の ID はステージごとに振り直されるため、ゲーム画面の外では必ず空に戻す
    engagedIdsRef.current = screen === ScreenState.GAME
      ? updateEngagedBosses(engagedIdsRef.current, enemies, player)
      : [];
    setIsBossBattle(engagedIdsRef.current.length > 0);
  }, [screen, enemies, player]);

  return isBossBattle;
}
