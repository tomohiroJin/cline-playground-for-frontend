/** 石の材質に足す見た目。標準の材質の陰影はそのまま使い、模様の読み方だけを差し替える */
import type * as THREE from 'three';
import { getAgeMap, getGrainMap } from './textures/stone-maps';

/** 石の細かさ。relief は目地のへこみを追い、grain は寄ったときの肌だけを足し、plain はどちらも省く */
export type StoneDetail = 'relief' | 'grain' | 'plain';

/** 細かさごとに別のシェーダを作り、使わない計算を残さない */
export const STONE_DEFINES: Record<StoneDetail, Record<string, string>> = {
  relief: { STANDARD: '', STONE_RELIEF: '', STONE_GRAIN: '' },
  grain: { STANDARD: '', STONE_GRAIN: '' },
  plain: { STANDARD: '' },
};

const VERTEX_PARS = /* glsl */ `
  varying vec3 vStoneWorld;
`;
const VERTEX_MAIN = /* glsl */ `
  vec4 stoneWorld = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    stoneWorld = instanceMatrix * stoneWorld;
  #endif
  vStoneWorld = (modelMatrix * stoneWorld).xyz;
`;

const FRAGMENT_PARS = /* glsl */ `
  uniform sampler2D uGrain; uniform sampler2D uAge; varying vec3 vStoneWorld;
  // 目地の深さ（模様の座標での長さ）
  const float RELIEF_DEPTH = 0.024;
  const int RELIEF_STEPS = 8;

  // 凹凸を追うと座標が飛ぶので、細かさを自分で渡す。この読み方は重いため、追うときだけ使う
  vec4 readStone(sampler2D image, vec2 uv, vec2 dx, vec2 dy) {
    #ifdef STONE_RELIEF
      return textureGrad(image, uv, dx, dy);
    #else
      return texture2D(image, uv);
    #endif
  }

  // 視線が石の凹凸に当たる所の、模様の座標を求める
  // 何度も読むので、斜めの補正をしない軽い読み方を使う
  vec2 traceStone(vec2 uv, float lod, vec2 slope) {
    float layer = 1.0 / float(RELIEF_STEPS);
    float depth = 0.0;
    float gap = 1.0 - textureLod(normalMap, uv, lod).a;
    float lastGap = gap;
    vec2 at = uv;
    for (int i = 0; i < RELIEF_STEPS; i++) {
      if (depth >= gap) break;
      lastGap = gap - depth;
      depth += layer;
      at = uv + slope * depth;
      gap = 1.0 - textureLod(normalMap, at, lod).a;
    }
    float over = depth - gap;
    float back = over / max(over + lastGap, 0.0001);
    return at - slope * layer * clamp(back, 0.0, 1.0);
  }
`;

const FRAGMENT_MAP = /* glsl */ `
  float stoneDistance = length(vViewPosition);
  vec2 stoneDx = dFdx(vMapUv);
  vec2 stoneDy = dFdy(vMapUv);
  vec2 stoneUv = vMapUv;
  float reliefFade = 1.0 - smoothstep(3.0, 6.0, stoneDistance);
  #ifdef STONE_RELIEF
  vec3 stoneFacing = normalize(vNormal);
  mat3 stoneFrame = getTangentFrame(-vViewPosition, stoneFacing, vMapUv);
  vec3 view = vViewPosition / stoneDistance;
  vec2 slope = -vec2(dot(view, stoneFrame[0]), dot(view, stoneFrame[1])) / max(dot(view, stoneFacing), 0.3);
  vec2 texels = vec2(textureSize(normalMap, 0));
  float lod = max(0.0, 0.5 * log2(min(dot(stoneDx * texels, stoneDx * texels), dot(stoneDy * texels, stoneDy * texels))) + 0.5);
  if (reliefFade > 0.0) stoneUv = traceStone(vMapUv, lod, slope * RELIEF_DEPTH * reliefFade);
  #endif
  vec4 stoneSurface = readStone(normalMap, stoneUv, stoneDx, stoneDy);
  // 寄ったときだけ見える、細かな石の肌
  float grainFade = 1.0 - smoothstep(1.0, 3.2, stoneDistance);
  vec4 stoneGrain = vec4(0.5, 0.5, 1.0, 0.5);
  #ifdef STONE_GRAIN
    stoneGrain = readStone(uGrain, stoneUv * 5.3, stoneDx * 5.3, stoneDy * 5.3);
  #endif
  diffuseColor *= readStone(map, stoneUv, stoneDx, stoneDy);
  diffuseColor.rgb *= mix(1.0, 0.62 + 0.42 * stoneGrain.a, grainFade);

  // 場所ごとの古び。模様の繰り返しを目立たせない
  float upright = 1.0 - abs(normalize(cross(dFdx(vStoneWorld), dFdy(vStoneWorld))).y);
  vec2 agePlace = upright > 0.5 ? vec2(vStoneWorld.x + vStoneWorld.z, vStoneWorld.y) : vStoneWorld.xz;
  vec4 aging = texture2D(uAge, agePlace * 0.11);
  float age = aging.r;
  float patches = aging.g;
  diffuseColor.rgb *= mix(0.66, 1.0, smoothstep(0.3, 0.62, age));
  diffuseColor.rgb *= mix(vec3(0.86, 0.95, 1.06), vec3(1.04, 0.95, 0.82), smoothstep(0.35, 0.65, aging.b));
  // 上から垂れた染み
  float drip = smoothstep(0.55, 0.72, texture2D(uAge, agePlace * vec2(0.37, 0.025)).a) * upright;
  diffuseColor.rgb *= 1.0 - drip * 0.42;
  // 足元の湿りと苔。苔は目地などのへこみに付く
  float foot = smoothstep(0.95, 0.0, vStoneWorld.y + (patches - 0.5) * 1.1) * step(-0.2, vStoneWorld.y) * upright;
  float moss = foot * smoothstep(0.42, 0.62, patches) * smoothstep(0.95, 0.45, stoneSurface.a);
  diffuseColor.rgb *= 1.0 - foot * 0.35;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.062, 0.022) * (0.5 + stoneGrain.a), moss * 0.8);
`;

const FRAGMENT_ROUGHNESS = /* glsl */ `
  float roughnessFactor = roughness * readStone(roughnessMap, stoneUv, stoneDx, stoneDy).g;
  roughnessFactor *= 1.0 - max(foot * 0.35, drip * 0.1) * (1.0 - moss);
`;

const FRAGMENT_NORMAL = /* glsl */ `
  vec3 mapN = stoneSurface.xyz * 2.0 - 1.0;
  mapN.xy += (stoneGrain.xy * 2.0 - 1.0) * 0.75 * grainFade;
  mapN.xy *= normalScale;
  normal = normalize(tbn * mapN);
`;

/** meshStandardMaterial の onBeforeCompile に渡す。map・normalMap・roughnessMap がある材質に使う */
export const applyStoneLook = (shader: THREE.WebGLProgramParametersWithUniforms): void => {
  shader.uniforms.uAge = { value: getAgeMap() };
  shader.uniforms.uGrain = { value: getGrainMap() };
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${VERTEX_PARS}`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n${VERTEX_MAIN}`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <roughnessmap_pars_fragment>', `#include <roughnessmap_pars_fragment>\n${FRAGMENT_PARS}`)
    .replace('#include <map_fragment>', FRAGMENT_MAP)
    .replace('#include <roughnessmap_fragment>', FRAGMENT_ROUGHNESS)
    .replace('#include <normal_fragment_maps>', FRAGMENT_NORMAL);
};
