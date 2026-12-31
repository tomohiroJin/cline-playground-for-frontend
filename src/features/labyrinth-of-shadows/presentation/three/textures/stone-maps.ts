import * as THREE from 'three';
import { generateStoneTexture, type StoneKind } from './stone-texture';

/** Uint8Array(RGBA) から繰り返しラップの DataTexture を生成 */
function toDataTexture(pixels: Uint8Array, size: number, srgb: boolean): THREE.DataTexture {
  const tex = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  // 反復テクスチャのチラつき/ブロック状を防ぐため linear+mipmap にする
  // （床/天井/壁で何度も繰り返し表示されるため、Nearest だと遠景でシマー、近景でブロック状に見える）
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  // 床を斜めに見ても、ぼやけないようにする
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export interface StoneMaps {
  readonly map: THREE.DataTexture;
  readonly roughnessMap: THREE.DataTexture;
  readonly normalMap: THREE.DataTexture;
}

const TEXTURE_SIZE = 512;
const cache = new Map<StoneKind, StoneMaps>();

/**
 * 石積みの color/roughness/normal を DataTexture 化して返す。
 * 生成は決定論的で時間がかかるので、種別ごとに1回だけ作って使い回す。
 * 何枚貼るかは、形の側の UV で決める
 */
export function getStoneMaps(kind: StoneKind): StoneMaps {
  const cached = cache.get(kind);
  if (cached) return cached;
  const t = generateStoneTexture({ size: TEXTURE_SIZE, seed: 1337, kind });
  const maps = {
    map: toDataTexture(t.color, TEXTURE_SIZE, true),
    roughnessMap: toDataTexture(t.roughness, TEXTURE_SIZE, false),
    normalMap: toDataTexture(t.normal, TEXTURE_SIZE, false),
  };
  cache.set(kind, maps);
  return maps;
}
