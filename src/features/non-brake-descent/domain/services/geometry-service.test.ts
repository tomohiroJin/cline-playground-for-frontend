import { OBSTACLE_TYPE } from '../constants';
import { buildObstacle } from '../../__tests__/helpers/test-factories';
import { CONFIG } from '../config';
import { RAMP_TYPE } from '../constants';
import type { Ramp } from '../types';
import { geometryDomain } from './geometry-service';

describe('geometryDomain', () => {
  const width = CONFIG.screen.width;
  const height = CONFIG.ramp.height;

  describe('getRampGeometry', () => {
    it('NORMAL タイプ dir=1 のジオメトリを正しく計算する', () => {
      // Arrange
      const ramp: Ramp = { dir: 1, obs: [], type: RAMP_TYPE.NORMAL, isGoal: false };

      // Act
      const geo = geometryDomain.getRampGeometry(ramp, width, height);

      // Assert
      expect(geo.lx).toBe(20);
      expect(geo.rx).toBe(width - 30);
      expect(geo.ty).toBe(height * 0.1);
      expect(geo.by).toBe(height * 0.55);
    });

    it('NORMAL タイプ dir=-1 のジオメトリを正しく計算する', () => {
      // Arrange
      const ramp: Ramp = { dir: -1, obs: [], type: RAMP_TYPE.NORMAL, isGoal: false };

      // Act
      const geo = geometryDomain.getRampGeometry(ramp, width, height);

      // Assert
      expect(geo.lx).toBe(30);
      expect(geo.rx).toBe(width - 20);
      expect(geo.ty).toBe(height * 0.55);
      expect(geo.by).toBe(height * 0.1);
    });

    it('STEEP タイプのジオメトリを正しく計算する', () => {
      // Arrange
      const ramp: Ramp = { dir: 1, obs: [], type: RAMP_TYPE.STEEP, isGoal: false };

      // Act
      const geo = geometryDomain.getRampGeometry(ramp, width, height);

      // Assert
      expect(geo.ty).toBe(0);
      expect(geo.by).toBe(height * 0.75);
    });

    it('GENTLE タイプのジオメトリを正しく計算する', () => {
      // Arrange
      const ramp: Ramp = { dir: 1, obs: [], type: RAMP_TYPE.GENTLE, isGoal: false };

      // Act
      const geo = geometryDomain.getRampGeometry(ramp, width, height);

      // Assert
      expect(geo.ty).toBe(height * 0.25);
      expect(geo.by).toBe(height * 0.45);
    });

    it('V_SHAPE タイプのジオメトリを正しく計算する', () => {
      // Arrange
      const ramp: Ramp = { dir: 1, obs: [], type: RAMP_TYPE.V_SHAPE, isGoal: false };

      // Act
      const geo = geometryDomain.getRampGeometry(ramp, width, height);

      // Assert
      expect(geo.ty).toBe(height * 0.15);
      expect(geo.by).toBe(height * 0.15);
      expect(geo.midY).toBe(height * 0.55);
    });
  });

  describe('getSlopeY', () => {
    it('NORMAL タイプで中間位置の Y 座標を計算する', () => {
      // Arrange
      const ramp: Ramp = { dir: 1, obs: [], type: RAMP_TYPE.NORMAL, isGoal: false };
      const geo = geometryDomain.getRampGeometry(ramp, width, height);
      const midX = (geo.lx + geo.rx) / 2;

      // Act
      const y = geometryDomain.getSlopeY(midX, geo, ramp.type);

      // Assert: 線形補間の中間値
      const expected = (geo.ty + geo.by) / 2;
      expect(y).toBeCloseTo(expected);
    });

    it('V_SHAPE タイプで前半の Y 座標を計算する', () => {
      // Arrange
      const ramp: Ramp = { dir: 1, obs: [], type: RAMP_TYPE.V_SHAPE, isGoal: false };
      const geo = geometryDomain.getRampGeometry(ramp, width, height);
      // t = 0.25（前半の中間）
      const x = geo.lx + (geo.rx - geo.lx) * 0.25;

      // Act
      const y = geometryDomain.getSlopeY(x, geo, ramp.type);

      // Assert: ty と midY の中間値
      expect(y).toBeCloseTo((geo.ty + geo.midY!) / 2);
    });

    it('V_SHAPE タイプで後半の Y 座標を計算する', () => {
      // Arrange
      const ramp: Ramp = { dir: 1, obs: [], type: RAMP_TYPE.V_SHAPE, isGoal: false };
      const geo = geometryDomain.getRampGeometry(ramp, width, height);
      // t = 0.75（後半の中間）
      const x = geo.lx + (geo.rx - geo.lx) * 0.75;

      // Act
      const y = geometryDomain.getSlopeY(x, geo, ramp.type);

      // Assert: midY と by の中間値
      expect(y).toBeCloseTo((geo.midY! + geo.by) / 2);
    });
  });

  describe('getObstacleX', () => {
    it('dir=1 で障害物の X 座標を計算する', () => {
      // Arrange
      const obs = { pos: 0.5 };
      const ramp = { dir: 1 as const };

      // Act
      const x = geometryDomain.getObstacleX(obs, ramp, width);

      // Assert
      expect(x).toBe(40 + 0.5 * (width - 80));
    });

    it('dir=-1 で障害物の X 座標を反転計算する', () => {
      // Arrange
      const obs = { pos: 0.5 };
      const ramp = { dir: -1 as const };

      // Act
      const x = geometryDomain.getObstacleX(obs, ramp, width);

      // Assert
      expect(x).toBe(width - 40 - 0.5 * (width - 80));
    });
  });

  describe('getRampColor', () => {
    it('インデックス 0 で最初の色を返す', () => {
      // Act
      const color = geometryDomain.getRampColor(0);

      // Assert
      expect(color.bg).toBe('#1a2244');
    });

    it('インデックスがラップアラウンドする', () => {
      // Act: 色の配列が 6 色、15ランプごとにインデックス変化
      const color0 = geometryDomain.getRampColor(0);
      const color90 = geometryDomain.getRampColor(90);

      // Assert: Math.floor(90/15) % 6 = 0 → 同じ色
      expect(color90.bg).toBe(color0.bg);
    });
  });

  describe('isInViewport', () => {
    it('画面内のランプを表示対象と判定する', () => {
      // Act & Assert
      expect(geometryDomain.isInViewport(0, height, CONFIG.screen.height)).toBe(true);
    });

    it('画面外上方のランプを非表示と判定する', () => {
      // Act & Assert
      expect(geometryDomain.isInViewport(-height - 21, height, CONFIG.screen.height)).toBe(false);
    });

    it('画面外下方のランプを非表示と判定する', () => {
      // Act & Assert
      expect(geometryDomain.isInViewport(CONFIG.screen.height + 21, height, CONFIG.screen.height)).toBe(false);
    });
  });

  describe('getObstacleOffset', () => {
    it('歩く敵は左右に最大25、上下に最大2だけ揺れること', () => {
      const enemy = buildObstacle({ t: OBSTACLE_TYPE.ENEMY, phase: Math.PI / 2, walkPos: Math.PI / 2, moveDir: 1 });
      expect(geometryDomain.getObstacleOffset(enemy, 0)).toEqual({ dx: 25, dy: 2 });
      expect(geometryDomain.getObstacleOffset({ ...enemy, moveDir: -1 }, 0).dx).toBe(-25);
    });

    it('飛ぶ敵は、坂から34の高さを中心に上下にだけ最大3揺れること', () => {
      const enemy = buildObstacle({ t: OBSTACLE_TYPE.ENEMY_V, vSpeed: Math.PI / 20 });
      const offset = geometryDomain.getObstacleOffset(enemy, 10);
      expect(offset.dx).toBe(0);
      expect(offset.dy).toBeCloseTo(-31);
    });

    it('敵でない障害物は動かないこと', () => {
      expect(geometryDomain.getObstacleOffset(buildObstacle({ t: OBSTACLE_TYPE.ROCK }), 10)).toEqual({ dx: 0, dy: 0 });
    });
  });
});
