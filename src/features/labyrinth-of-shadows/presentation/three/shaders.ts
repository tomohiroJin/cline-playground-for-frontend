/** 炎・影の者・霧など、標準の材質では描けない物のシェーダ */

/** 値ノイズ。GLSL の断片として使う */
export const NOISE_GLSL = /* glsl */ `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { return noise(p) * 0.55 + noise(p * 2.1) * 0.3 + noise(p * 4.3) * 0.15; }
`;

/** three.js の指数フォグと同じ式 */
export const FOG_GLSL = /* glsl */ `
  uniform vec3 uFogColor; uniform float uFogDensity;
  float fogAmount(float depth) { return 1.0 - exp(-uFogDensity * uFogDensity * depth * depth); }
`;

/** いつもカメラを向く板。InstancedMesh の行列から、位置と大きさだけを使う */
const BILLBOARD_VERTEX = /* glsl */ `
  attribute vec3 aTint; attribute float aSeed;
  varying vec2 vUv; varying vec3 vTint; varying float vSeed; varying float vDepth;
  void main() {
    vUv = uv; vTint = aTint; vSeed = aSeed;
    vec4 center = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float size = length(instanceMatrix[0].xyz);
    center.xy += position.xy * size;
    vDepth = -center.z;
    gl_Position = projectionMatrix * center;
  }
`;

export const FLAME_SHADER = {
  vertexShader: BILLBOARD_VERTEX,
  fragmentShader: /* glsl */ `
    uniform float uTime; varying vec2 vUv; varying vec3 vTint; varying float vSeed; varying float vDepth;
    ${NOISE_GLSL} ${FOG_GLSL}
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float rise = uTime * 1.9 + vSeed * 17.0;
      float height = vUv.y;
      p.x += (fbm(vec3(p.x * 1.5, p.y * 1.6 - rise, vSeed)) - 0.5) * 0.9 * height;
      float width = 0.002 + 0.36 * pow(1.0 - height, 0.65) * smoothstep(0.0, 0.18, height);
      float body = smoothstep(width, width * 0.2, abs(p.x)) * smoothstep(1.0, 0.55, height) * smoothstep(0.02, 0.12, height);
      float core = smoothstep(width * 0.55, 0.0, abs(p.x)) * smoothstep(0.75, 0.1, height) * smoothstep(0.02, 0.12, height);
      float halo = exp(-dot(p - vec2(0.0, -0.35), p - vec2(0.0, -0.35)) * 3.2) * 0.22 * (1.0 - smoothstep(0.7, 1.0, length(p)));
      vec3 color = vTint * (body * 2.2 + halo) + vec3(1.0, 0.9, 0.7) * core * 2.4;
      color *= 1.0 - fogAmount(vDepth) * 0.7;
      gl_FragColor = vec4(color, 1.0);
    }
  `,
};

/** 影の者の布。裾が裂け、縁が煙のように揺れる */
export const CLOAK_SHADER = {
  vertexShader: /* glsl */ `
    uniform float uTime; uniform float uLunge;
    varying vec3 vNormalV; varying vec3 vView; varying vec3 vLocal; varying float vDepth;
    ${NOISE_GLSL}
    void main() {
      vec3 p = position;
      float loose = smoothstep(1.5, 0.0, p.y);
      float n = fbm(vec3(p.x * 3.0, p.y * 1.6 - uTime * 0.7, p.z * 3.0 + uTime * 0.25)) - 0.5;
      p += normal * n * (0.05 + loose * 0.22);
      p.x += sin(uTime * 1.3 + p.y * 2.5) * 0.05 * loose;
      // 走ると布が後ろへ流れ、上体が前へ倒れる
      p.z += uLunge * (smoothstep(0.7, 1.9, p.y) * 0.32 - loose * 0.4);
      vLocal = position;
      vNormalV = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vView = normalize(-mv.xyz); vDepth = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime; uniform vec3 uRim; uniform float uOpacity; uniform float uLit;
    varying vec3 vNormalV; varying vec3 vView; varying vec3 vLocal; varying float vDepth;
    ${NOISE_GLSL} ${FOG_GLSL}
    void main() {
      float angle = atan(vLocal.z, vLocal.x);
      float tatter = fbm(vec3(cos(angle) * 4.0, vLocal.y * 1.4 - uTime * 0.5, sin(angle) * 4.0));
      float hem = smoothstep(0.0, 0.75, vLocal.y);
      if (tatter > hem + 0.42) discard;
      vec3 normal = normalize(vNormalV) * (gl_FrontFacing ? 1.0 : -1.0);
      float facing = clamp(dot(normal, normalize(vView)), 0.0, 1.0);
      float rim = pow(1.0 - facing, 2.6);
      float fold = fbm(vec3(cos(angle) * 7.0, vLocal.y * 1.2, sin(angle) * 7.0));
      // ほとんど光を返さない布。ひだだけがランタンにかすかに浮く
      vec3 cloth = vec3(0.0025, 0.002, 0.003) + vec3(0.011, 0.007, 0.005) * uLit * pow(facing, 1.5) * smoothstep(0.35, 0.75, fold);
      // 頭巾の中は、のぞき込んでも何も見えない
      float face = smoothstep(0.17, 0.09, length(vec2(vLocal.x, (vLocal.y - 1.76) * 0.8))) * step(0.0, vLocal.z);
      cloth *= 1.0 - face;
      rim *= 1.0 - face;
      vec3 color = cloth + uRim * rim * (0.1 + tatter * 0.45);
      if (!gl_FrontFacing) color *= 0.15;
      float alpha = uOpacity * mix(1.0, 0.55, rim) * smoothstep(-0.1, 0.35, hem + 0.35 - tatter * 0.4);
      gl_FragColor = vec4(mix(color, uFogColor, fogAmount(vDepth)), alpha);
    }
  `,
};

/** 黒い煙。背景より暗い色で塗り、光を吸っているように見せる */
export const SMOKE_SHADER = {
  vertexShader: BILLBOARD_VERTEX,
  fragmentShader: /* glsl */ `
    uniform float uTime; uniform float uOpacity; varying vec2 vUv; varying vec3 vTint; varying float vSeed; varying float vDepth;
    ${NOISE_GLSL} ${FOG_GLSL}
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float puff = fbm(vec3(p * 1.8, vSeed * 9.0 + uTime * 0.35));
      float alpha = smoothstep(1.0, 0.1, length(p) + (puff - 0.5) * 1.1) * 0.5 * uOpacity;
      gl_FragColor = vec4(mix(vTint, uFogColor, fogAmount(vDepth)), alpha);
    }
  `,
};

/** 天窓から差す光の筋 */
export const SHAFT_SHADER = {
  vertexShader: /* glsl */ `
    varying vec2 vUv; varying vec3 vNormalV; varying vec3 vView; varying vec3 vWorld;
    void main() {
      vUv = uv; vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz;
      vec4 mv = viewMatrix * world; vNormalV = normalize(normalMatrix * normal); vView = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime; uniform vec3 uColor; uniform float uStrength;
    varying vec2 vUv; varying vec3 vNormalV; varying vec3 vView; varying vec3 vWorld;
    ${NOISE_GLSL}
    void main() {
      float edge = pow(abs(dot(normalize(vNormalV), normalize(vView))), 1.8);
      float streak = 0.55 + 0.45 * noise(vec3(vUv.x * 22.0, vUv.y * 0.6, uTime * 0.12));
      float dust = 0.7 + 0.5 * fbm(vWorld * 1.3 + vec3(0.0, -uTime * 0.12, uTime * 0.05));
      float fade = smoothstep(0.0, 0.3, vUv.y) * (0.35 + 0.65 * vUv.y);
      gl_FragColor = vec4(uColor * edge * streak * dust * fade * uStrength, 1.0);
    }
  `,
};

/** 床をはう霧 */
export const MIST_SHADER = {
  vertexShader: /* glsl */ `
    varying vec3 vWorld; varying float vDepth;
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz;
      vec4 mv = viewMatrix * world; vDepth = -mv.z; gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime; uniform vec3 uColor; varying vec3 vWorld; varying float vDepth;
    ${NOISE_GLSL} ${FOG_GLSL}
    void main() {
      float drift = fbm(vec3(vWorld.x * 0.7 + uTime * 0.06, uTime * 0.07, vWorld.z * 0.7 - uTime * 0.04));
      float alpha = smoothstep(0.42, 0.85, drift) * 0.3 * smoothstep(0.4, 2.2, vDepth) * (1.0 - fogAmount(vDepth));
      gl_FragColor = vec4(uColor, alpha);
    }
  `,
};

/** カメラのまわりに漂う塵。範囲から出た粒は反対側へ回す */
export const DUST_SHADER = {
  vertexShader: /* glsl */ `
    uniform float uTime; uniform vec3 uCenter; uniform float uPixel; attribute float aSeed; varying float vAlpha;
    const float RANGE = 7.0;
    void main() {
      vec3 drift = vec3(sin(uTime * 0.21 + aSeed * 40.0) * 0.4, -uTime * 0.045 * (0.5 + aSeed), cos(uTime * 0.17 + aSeed * 25.0) * 0.4);
      vec3 p = mod(position + drift - uCenter + RANGE * 0.5, RANGE) - RANGE * 0.5 + uCenter;
      vec4 mv = viewMatrix * vec4(p, 1.0);
      float depth = -mv.z;
      vAlpha = smoothstep(0.25, 0.9, depth) * smoothstep(3.6, 1.4, depth) * (0.35 + 0.65 * abs(sin(uTime * 0.6 + aSeed * 60.0)));
      gl_PointSize = uPixel * (0.5 + aSeed) * 3.4 / max(depth, 0.3);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uColor; varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      gl_FragColor = vec4(uColor * vAlpha * smoothstep(0.5, 0.05, d), 1.0);
    }
  `,
};
