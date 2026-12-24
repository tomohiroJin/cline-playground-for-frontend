// ゲーム盤面描画コンポーネント

import React from 'react';
import type { GameState } from '../../domain/types';
import { CONFIG } from '../../domain/constants';
import { blockDomain } from '../../domain/block';
import { CellComponent } from './CellView';
import { BulletView } from './BulletView';
import { PlayerShip } from './PlayerShip';
import { LaserEffectComponent, ExplosionEffectComponent, BlastEffectComponent } from './Effects';
import { GameArea, DangerLine } from '../FalldownShooterPage.styles';

interface GameBoardProps {
  state: GameState;
  playerX: number;
  cellSize: number;
  explosions: { id: string; x: number; y: number }[];
  laserX: number | null;
  showBlast: boolean;
}

/** グリッド・ブロック・弾丸・エフェクト・プレイヤーを描画する */
export const GameBoard: React.FC<GameBoardProps> = ({
  state,
  playerX,
  cellSize,
  explosions,
  laserX,
  showBlast,
}) => {
  const { width, height } = CONFIG.grid;

  return (
    <GameArea
      $width={width * cellSize}
      $height={height * cellSize}
      role="region"
      aria-label="シューティングパズルゲーム画面"
      tabIndex={0}
    >
      {state.grid.map((row, y) =>
        row.map(
          (color, x) =>
            color && <CellComponent key={`g${x}${y}`} x={x} y={y} color={color} size={cellSize} />
        )
      )}

      {state.blocks.map(block =>
        blockDomain.getCells(block).map(
          (cell, i) =>
            cell.y >= 0 && (
              <CellComponent
                key={`b${block.id}${i}`}
                x={cell.x}
                y={cell.y}
                color={block.color}
                size={cellSize}
                power={i === 0 ? block.power : null}
              />
            )
        )
      )}

      {state.bullets.map(b => (
        <BulletView key={b.id} bullet={b} size={cellSize} />
      ))}
      {explosions.map(e => (
        <ExplosionEffectComponent key={e.id} x={e.x} y={e.y} size={cellSize} />
      ))}
      {laserX !== null && <LaserEffectComponent x={laserX} size={cellSize} height={height} />}
      <BlastEffectComponent visible={showBlast} />
      <PlayerShip x={playerX} y={state.playerY} size={cellSize} />

      <DangerLine $top={cellSize * CONFIG.dangerLine} />
    </GameArea>
  );
};
