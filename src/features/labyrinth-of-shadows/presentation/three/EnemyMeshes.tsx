import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { GameState, Enemy } from '../../domain/types';
import { distance } from '../../../../shared/utils/math-utils';
import { canShowEnemy } from './grasp-pose';
import type { SceneFx } from './scene-fx';
import { ShadowFigure } from './ShadowFigure';

const RAGE = { chase: 1, search: 0.35, patrol: 0 } as const;

interface EnemyMeshesProps {
  gameRef: React.MutableRefObject<GameState | null>;
  fxRef: React.RefObject<SceneFx>;
}

/** 敵1体。動いている間だけ表示し、毎フレーム位置を反映する */
function SingleEnemy({ enemy, gameRef, fxRef }: EnemyMeshesProps & { enemy: Enemy }) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const g = groupRef.current;
    if (!g) return;
    const game = gameRef.current;
    g.visible = enemy.active && game !== null
      && canShowEnemy(distance(enemy.x, enemy.y, game.player.x, game.player.y), fxRef.current.hurt, game.invince > 0);
    if (!g.visible) return;
    // enemy.x/y は game-logic が毎フレーム書き換える live な値
    g.position.set(enemy.x, 0.04 + Math.sin(clock.elapsedTime * 1.7 + enemy.actTime) * 0.04, enemy.y);
    // 顔が進行方向を向くように回転（local +Z を (cos dir, sin dir) に合わせる）
    g.rotation.y = Math.PI / 2 - enemy.dir;
    // テレポート型は、輪郭がときどき横に裂ける
    g.scale.x = enemy.type === 'teleporter' && Math.sin(clock.elapsedTime * 11) > 0.86 ? 1.35 : 1;
  });

  return (
    <group ref={groupRef}>
      <ShadowFigure type={enemy.type} getRage={() => RAGE[enemy.aiState]} />
    </group>
  );
}

/** 全敵を描画する。敵配列は対局中に長さが変わらない */
export function EnemyMeshes({ gameRef, fxRef }: EnemyMeshesProps) {
  const enemies = gameRef.current?.enemies ?? [];
  return <>{enemies.map((enemy, i) => <SingleEnemy key={i} enemy={enemy} gameRef={gameRef} fxRef={fxRef} />)}</>;
}
