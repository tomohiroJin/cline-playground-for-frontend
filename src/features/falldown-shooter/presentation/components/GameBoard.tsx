// ゲーム盤面描画コンポーネント

import React, { useMemo } from 'react';
import type { GameState } from '../../domain/types';
import { CONFIG } from '../../domain/constants';
import { blockDomain } from '../../domain/block';
import { gameLogic } from '../../domain/game-logic';
import type { DropTrailItem } from '../hooks/use-drop-trails';
import { CellComponent } from './CellView';
import { BulletView } from './BulletView';
import { PlayerShip } from './PlayerShip';
import { ShotPreviewView } from './ShotPreviewView';
import { DropTrailComponent, LaserEffectComponent, ExplosionEffectComponent, BlastEffectComponent } from './Effects';
import { GameArea, DangerLine } from '../FalldownShooterPage.styles';

interface GameBoardProps {
  state: GameState;
  playerX: number;
  cellSize: number;
  explosions: { id: string; x: number; y: number }[];
  trails: DropTrailItem[];
  laserX: number | null;
  showBlast: boolean;
}

/** グリッド・ブロック・撃つ前の見通し・弾丸・エフェクト・プレイヤーを描画する */
export const GameBoard: React.FC<GameBoardProps> = ({
  state,
  playerX,
  cellSize,
  explosions,
  trails,
  laserX,
  showBlast,
}) => {
  const { width, height } = CONFIG.grid;
  const { blocks, grid, playerY } = state;
  const preview = useMemo(
    () => gameLogic.previewShot(playerX, playerY, blocks, grid),
    [playerX, playerY, blocks, grid]
  );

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
                hard={block.hard}
              />
            )
        )
      )}

      {preview && <ShotPreviewView preview={preview} size={cellSize} />}

      {state.bullets.map(b => (
        <BulletView key={b.id} bullet={b} size={cellSize} />
      ))}
      {trails.map(({ id, ...drop }) => (
        <DropTrailComponent key={id} drop={drop} size={cellSize} />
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
