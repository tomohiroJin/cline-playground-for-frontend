import { render } from '@testing-library/react';
import { CONFIG } from '../../domain/config';
import { OBSTACLE_TYPE } from '../../domain/constants';
import { geometryDomain } from '../../domain/services/geometry-service';
import { collidePlayer } from '../../application/game-loop/collide-player';
import { buildObstacle, buildPlayer, buildRamp } from '../../__tests__/helpers/test-factories';
import { ObstacleRenderer } from './EntityRenderers';

const WIDTH = CONFIG.screen.width;

describe('敵の描画位置', () => {
  it.each([
    ['歩く敵', OBSTACLE_TYPE.ENEMY, 0],
    ['飛ぶ敵', OBSTACLE_TYPE.ENEMY_V, -45],
  ])('%s は、描かれている位置を中心に当たること', (_name, type, playerY) => {
    const enemy = buildObstacle({ t: type, walkPos: 1, vSpeed: 0.15 });
    const ramp = buildRamp({ obs: [enemy] });
    const baseX = geometryDomain.getObstacleX(enemy, ramp, WIDTH);
    for (let frame = 0; frame < 130; frame += 10) {
      const { container, unmount } = render(
        <svg>
          <ObstacleRenderer obs={enemy} ox={baseX} oy={0} frame={frame} />
        </svg>
      );
      const [, dx] = /translate\(([-\d.e]+), /.exec(container.querySelector('g')?.getAttribute('transform') ?? '') ?? [];
      const drawnX = baseX + Number(dx);
      unmount();

      // 触れた（跳ね返った）x の範囲を実際の判定で調べ、その中心と描画位置を比べる
      const touched: number[] = [];
      for (let x = baseX - 80; x <= baseX + 80; x++) {
        const onBounce = jest.fn();
        collidePlayer(
          buildPlayer({ x, y: playerY, jumping: playerY < 0 }),
          ramp,
          { rank: 0, godMode: false, frame, screenWidth: WIDTH, passedObstacles: new Set(), nearObstacles: new Set() },
          { onDie: jest.fn(), onScore: jest.fn(), onEffect: jest.fn(), onEnemyKill: jest.fn(), onNearMiss: jest.fn(), onBounce }
        );
        if (onBounce.mock.calls.length > 0) touched.push(x);
      }
      expect(touched.length).toBeGreaterThan(0);
      const hitCenter = (touched[0] + touched[touched.length - 1]) / 2;
      expect(Math.abs(hitCenter - drawnX)).toBeLessThanOrEqual(1);
    }
  });
});
