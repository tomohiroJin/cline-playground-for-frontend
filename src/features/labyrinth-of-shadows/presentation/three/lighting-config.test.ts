import {
  MOOD,
  torchFlicker,
  torchIntensity,
  BLOOM_CONFIG,
  VIGNETTE_CONFIG,
  bloomIntensity,
  TORCH_DECAY,
  torchLift,
} from './lighting-config';
import * as THREE from 'three';
import { CONFIG } from '../../domain/config';
import { MAX_PITCH } from '../hooks/use-pointer-look';
import { generateStoneTexture } from './textures/stone-texture';

describe('lighting-config', () => {
  it('MOOD は現行路線（暗紫フォグ・橙トーチ）を維持する', () => {
    expect(MOOD.fog).toBe('#05040a');
    expect(MOOD.torch).toBe('#ffb060');
    expect(MOOD.fogDensity).toBeGreaterThan(0);
  });

  // 代表的な時刻サンプルで値域を確認（テスト本体にループを持ち込まないため it.each を使用）
  it.each([0, 0.37, 1, 2, 3.14, 5, 7.5, 9.63])(
    'torchFlicker(%f) は概ね 0〜1 の範囲に収まる',
    (t) => {
      const v = torchFlicker(t);
      expect(v).toBeGreaterThanOrEqual(-0.2);
      expect(v).toBeLessThanOrEqual(1.2);
    },
  );

  it('torchFlicker は決定論的（同一入力→同一出力）', () => {
    expect(torchFlicker(3.14)).toBe(torchFlicker(3.14));
  });

  it('torchIntensity は reducedMotion で揺らぎのない一定値を返す', () => {
    const a = torchIntensity(torchFlicker(1), true);
    const b = torchIntensity(torchFlicker(2), true);
    expect(a).toBe(b); // フリッカに依らず一定
    // 通常時はフリッカで変動する
    expect(torchIntensity(0, false)).not.toBe(torchIntensity(1, false));
  });

  it('bloomIntensity は reducedMotion で通常時以下に抑制される', () => {
    expect(bloomIntensity(true)).toBeLessThanOrEqual(bloomIntensity(false));
  });

  it('BLOOM/VIGNETTE パラメータが妥当な値域', () => {
    expect(BLOOM_CONFIG.luminanceThreshold).toBeGreaterThan(0);
    expect(BLOOM_CONFIG.luminanceThreshold).toBeLessThan(1);
    expect(VIGNETTE_CONFIG.darkness).toBeGreaterThan(0);
  });
});

/** 壁のテクスチャの、最も明るい画素が拡散反射する割合（線形の RGB） */
const findBrightestWallAlbedo = (): THREE.Color => {
  const { color } = generateStoneTexture({ size: 128, seed: 1337, kind: 'wall' });
  let max = 0;
  for (let i = 0; i < color.length; i += 4) if (color[i] > color[max]) max = i;
  return new THREE.Color().setRGB(color[max] / 255, color[max + 1] / 255, color[max + 2] / 255, THREE.SRGBColorSpace);
};
const WALL_ALBEDO = findBrightestWallAlbedo();
const TORCH_COLOR = new THREE.Color(MOOD.torch);

/**
 * 正面の壁の1点の輝度。three.js の点光源の式（強さ ÷ 距離^減衰 × 入射角の余弦 × 反射率 ÷ π）で求める。
 * 描画の方法（GPU かソフトウェアか）には左右されない
 */
const wallLuminance = (wallDistance: number, heightFromEye: number, pitch: number): number => {
  const range = Math.hypot(wallDistance, torchLift(pitch) - heightFromEye);
  const light = (torchIntensity(1, false, pitch) * (wallDistance / range)) / range ** TORCH_DECAY;
  const { r, g, b } = WALL_ALBEDO.clone().multiply(TORCH_COLOR).multiplyScalar(light / Math.PI);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

describe('壁に近づいたときの明るさ', () => {
  /** 走っているときの、画面の上端までの角度（視野の縦 84 度の半分） */
  const HALF_FOV = (42 * Math.PI) / 180;

  it.each([
    ['まっすぐ見て', 0],
    ['少し見上げて', MAX_PITCH / 2],
    ['いっぱいまで見上げて', MAX_PITCH],
    ['見下ろして', -MAX_PITCH],
  ])('%sも、画面に入る壁のどこもにじむ明るさに届かない', (_name, pitch) => {
    const samples: number[] = [];
    for (let d = CONFIG.player.radius; d <= 3; d += 0.05) {
      for (let a = -HALF_FOV; a <= HALF_FOV; a += 0.02) samples.push(wallLuminance(d, d * Math.tan(pitch + a), pitch));
    }
    expect(Math.max(...samples)).toBeLessThan(BLOOM_CONFIG.luminanceThreshold);
  });
});
