import { Enemy, EnemyTypeValue } from '../../types/enemy';
import { GameMap, Position } from '../../types/world';
import { RandomProvider } from '../../ports/random-provider';

export interface EnemyAiUpdateContext {
  enemy: Enemy;
  player: Position;
  map: GameMap;
  currentTime: number;
  random: RandomProvider;
}

export interface EnemyAiPolicy {
  supports(type: EnemyTypeValue): boolean;
  update(context: EnemyAiUpdateContext): Enemy;
}
