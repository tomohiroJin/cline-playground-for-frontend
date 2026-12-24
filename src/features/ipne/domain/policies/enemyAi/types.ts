import { Enemy, EnemyTypeValue } from '../../types/enemy';
import { GameMap, Position } from '../../types/world';

export interface EnemyAiUpdateContext {
  enemy: Enemy;
  player: Position;
  map: GameMap;
  currentTime: number;
}

export interface EnemyAiPolicy {
  supports(type: EnemyTypeValue): boolean;
  update(context: EnemyAiUpdateContext): Enemy;
}
