import * as THREE from 'three';
import { generateAgeTexture, generateStoneTexture, type StoneKind } from './stone-texture';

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

const AGE_SIZE = 256;
let ageMap: THREE.DataTexture | undefined;

/** 広い範囲の古びのむら。どの石にも、場所から決めた座標で重ねる */
export const getAgeMap = (): THREE.DataTexture => {
  ageMap ??= toDataTexture(generateAgeTexture(AGE_SIZE, 77), AGE_SIZE, false);
  ageMap.anisotropy = 1;
  return ageMap;
};

export interface StoneMaps {
  readonly map: THREE.DataTexture;
  readonly roughnessMap: THREE.DataTexture;
  readonly normalMap: THREE.DataTexture;
}

/** 画素の数。目の前まで寄れる壁だけ細かくする */
const TEXTURE_SIZE: Record<StoneKind, number> = { wall: 1024, floor: 512, ceiling: 512, block: 512 };
const cache = new Map<StoneKind, StoneMaps>();

/**
 * 石積みの color/roughness/normal を DataTexture 化して返す。
 * 生成は決定論的で時間がかかるので、種別ごとに1回だけ作って使い回す。
 * 何枚貼るかは、形の側の UV で決める
 */
export function getStoneMaps(kind: StoneKind): StoneMaps {
  const cached = cache.get(kind);
  if (cached) return cached;
  const size = TEXTURE_SIZE[kind];
  const t = generateStoneTexture({ size, seed: 1337, kind });
  const maps = {
    map: toDataTexture(t.color, size, true),
    roughnessMap: toDataTexture(t.roughness, size, false),
    normalMap: toDataTexture(t.normal, size, false),
  };
  cache.set(kind, maps);
  return maps;
}

let grainMap: THREE.DataTexture | undefined;

/** 寄ったときに重ねる石の肌。近くでしか使わないので、斜めの補正を省いて軽くする */
export const getGrainMap = (): THREE.DataTexture => {
  if (!grainMap) {
    grainMap = getStoneMaps('block').normalMap.clone();
    grainMap.anisotropy = 1;
    grainMap.needsUpdate = true;
  }
  return grainMap;
};
