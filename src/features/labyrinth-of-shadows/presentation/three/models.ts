/** 物の形。小さな部品を組み合わせて1つの形にまとめ、描画の回数を減らす */
import * as THREE from 'three';
import { mulberry32 } from './textures/stone-texture';

type Place = {
  readonly at?: readonly [number, number, number];
  readonly rotate?: readonly [number, number, number];
  readonly scale?: readonly [number, number, number];
};

/** 部品を置く。形によって有無が違う index は外してそろえる */
const place = (geometry: THREE.BufferGeometry, { at = [0, 0, 0], rotate = [0, 0, 0], scale = [1, 1, 1] }: Place = {}) => {
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(...at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotate)),
    new THREE.Vector3(...scale)
  );
  return (geometry.index ? geometry.toNonIndexed() : geometry).applyMatrix4(matrix);
};

/** 部品を1つの形にまとめる。どの部品も place を通り、index の無い同じ形式にそろっている */
const merge = (parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const merged = new THREE.BufferGeometry();
  (['position', 'normal', 'uv'] as const).forEach(name => {
    const arrays = parts.map(p => p.getAttribute(name).array);
    const joined = new Float32Array(arrays.reduce((sum, a) => sum + a.length, 0));
    arrays.reduce((offset, a) => {
      joined.set(a, offset);
      return offset + a.length;
    }, 0);
    merged.setAttribute(name, new THREE.BufferAttribute(joined, name === 'uv' ? 2 : 3));
  });
  parts.forEach(p => p.dispose());
  return merged;
};

const box = (w: number, h: number, d: number, p?: Place) => place(new THREE.BoxGeometry(w, h, d), p);
const rod = (radius: number, length: number, p?: Place, sides = 8) =>
  place(new THREE.CylinderGeometry(radius, radius, length, sides), p);
const ring = (radius: number, tube: number, p?: Place) => place(new THREE.TorusGeometry(radius, tube, 8, 24), p);
const lathe = (profile: readonly (readonly [number, number])[], segments: number, p?: Place) =>
  place(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments), p);
const repeat = <T>(count: number, f: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => f(i));

/** 頂点を乱して、割れた石のような形にする */
const roughen = (geometry: THREE.BufferGeometry, amount: number, seed: number) => {
  const rand = mulberry32(seed);
  const position = geometry.attributes.position;
  const moved = new Map<string, number>();
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const id = [x, y, z].map(v => v.toFixed(3)).join();
    // 同じ場所の頂点は同じだけ動かす（面の間に隙間を作らない）
    const scale = moved.get(id) ?? 1 + (rand() - 0.5) * amount;
    moved.set(id, scale);
    position.setXYZ(i, x * scale, y * scale, z * scale);
  }
  geometry.computeVertexNormals();
  return geometry;
};

/** 石の模様を、引き伸ばさずに貼る。面の向きごとに、位置から UV を決める */
const stoneMerge = (parts: readonly THREE.BufferGeometry[], tile = 1.6): THREE.BufferGeometry => {
  const geometry = merge(parts);
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const [ax, ay, az] = [normal.getX(i), normal.getY(i), normal.getZ(i)].map(Math.abs);
    const [u, v] = ay > ax && ay > az ? [x, z] : ax > az ? [z, y] : [x, y];
    uv.setXY(i, u / tile + 0.31, v / tile);
  }
  return geometry;
};

/** 角柱。壁から少し張り出し、上下に台が付く */
export const createPilaster = () => stoneMerge([
  box(0.34, 3, 0.14, { at: [0, 1.5, 0.07] }),
  box(0.46, 0.34, 0.22, { at: [0, 0.17, 0.11] }),
  box(0.4, 0.1, 0.18, { at: [0, 0.39, 0.09] }),
  box(0.44, 0.24, 0.22, { at: [0, 2.88, 0.11] }),
  box(0.38, 0.1, 0.17, { at: [0, 2.7, 0.085] }),
]);

/** 通路をまたぐ石の梁。両端に持ち送りが付く */
export const createBeam = () => stoneMerge([
  box(2, 0.24, 0.34, { at: [0, 2.88, 0] }),
  ...[-1, 1].flatMap(s => [
    box(0.24, 0.34, 0.3, { at: [s * 0.88, 2.6, 0] }),
    box(0.14, 0.26, 0.26, { at: [s * 0.93, 2.34, 0] }),
    box(0.34, 0.16, 0.3, { at: [s * 0.72, 2.7, 0], rotate: [0, 0, s * 0.5] }),
  ]),
]);

/** 壁の松明の受け金具。原点が壁で、+Z が通路 */
export const createSconce = () => merge([
  box(0.14, 0.32, 0.03, { at: [0, 0, 0.015] }),
  rod(0.018, 0.26, { at: [0, -0.02, 0.13], rotate: [Math.PI / 2 - 0.35, 0, 0] }),
  ring(0.075, 0.014, { at: [0, 0.06, 0.24], rotate: [Math.PI / 2, 0, 0] }),
  place(new THREE.CylinderGeometry(0.055, 0.028, 0.34, 8), { at: [0, 0.02, 0.24] }),
]);

export const createRubble = (seed: number) => merge(repeat(4, i => {
  const rand = mulberry32(seed + i * 31);
  const size = 0.05 + rand() * 0.09;
  return place(roughen(new THREE.IcosahedronGeometry(size, 1), 0.5, seed + i), {
    at: [(rand() - 0.5) * 0.26, size * 0.5, (rand() - 0.5) * 0.2], scale: [1.2, 0.75, 1],
  });
}));

/** 頭蓋骨と、散った骨 */
export const createBones = () => merge([
  place(new THREE.SphereGeometry(0.1, 14, 10), { at: [0, 0.1, 0], scale: [0.85, 0.95, 1.1] }),
  box(0.1, 0.06, 0.08, { at: [0, 0.035, 0.07] }),
  ...[[0.2, 0.4], [-0.18, 1.3], [0.12, 2.4]].flatMap(([x, turn], i) => [
    rod(0.014, 0.26, { at: [x, 0.02, 0.1 - i * 0.12], rotate: [Math.PI / 2, 0, turn] }, 6),
    ...[-1, 1].map(s => place(new THREE.SphereGeometry(0.024, 6, 5), {
      at: [x - Math.sin(turn) * 0.13 * s, 0.022, 0.1 - i * 0.12 + Math.cos(turn) * 0.13 * s],
    })),
  ]),
]);

/** 頭蓋骨の目の穴 */
export const createSkullSockets = () => merge([-1, 1].map(s =>
  place(new THREE.SphereGeometry(0.026, 8, 6), { at: [s * 0.036, 0.1, 0.095] })
));

/** 長さ1の鎖。原点が上の端 */
export const createChain = (links = 12) => merge(repeat(links, i =>
  place(new THREE.TorusGeometry(0.036, 0.009, 5, 10), {
    at: [0, -(i + 0.5) / links, 0], rotate: [0, (i % 2) * (Math.PI / 2), 0], scale: [0.72, 1.35, 1],
  })
));

/** 鍵。大きさ約0.5で、原点は輪の上 */
export const createKey = () => merge([
  ring(0.095, 0.022, { at: [0, -0.1, 0] }),
  ...repeat(3, i => ring(0.036, 0.011, {
    at: [Math.sin((i - 1) * 1.1) * 0.05, -0.1 + Math.cos((i - 1) * 1.1) * 0.028, 0],
  })),
  ring(0.03, 0.012, { at: [0, -0.215, 0], rotate: [Math.PI / 2, 0, 0] }),
  rod(0.018, 0.28, { at: [0, -0.35, 0] }),
  box(0.1, 0.028, 0.026, { at: [0.055, -0.475, 0] }),
  box(0.07, 0.024, 0.026, { at: [0.045, -0.425, 0] }),
  box(0.022, 0.05, 0.026, { at: [0.095, -0.452, 0] }),
]);

/** 薬瓶のガラスと、中の液体 */
export const createBottle = () => lathe([
  [0, 0], [0.11, 0], [0.14, 0.03], [0.145, 0.12], [0.11, 0.2], [0.045, 0.25], [0.04, 0.33], [0.058, 0.34], [0.055, 0.36], [0.03, 0.36],
], 20);
export const createLiquid = () => lathe([[0, 0.015], [0.1, 0.015], [0.128, 0.04], [0.13, 0.12], [0.112, 0.16], [0, 0.16]], 20);

/** 砂時計の枠と、砂 */
export const createHourglassFrame = () => merge([
  rod(0.13, 0.025, { at: [0, 0.0125, 0] }, 16), rod(0.13, 0.025, { at: [0, 0.3875, 0] }, 16),
  ...repeat(3, i => rod(0.01, 0.36, {
    at: [Math.cos((i / 3) * Math.PI * 2) * 0.11, 0.2, Math.sin((i / 3) * Math.PI * 2) * 0.11],
  })),
]);
export const createHourglassSand = () => lathe([
  [0, 0.03], [0.085, 0.03], [0.08, 0.1], [0.015, 0.2], [0.08, 0.3], [0.085, 0.37], [0, 0.37],
], 16);

/** 巻いた地図 */
export const createScroll = () => merge([
  rod(0.045, 0.42, { at: [0, 0.06, -0.07], rotate: [0, 0, Math.PI / 2] }, 14),
  rod(0.045, 0.42, { at: [0, 0.06, 0.13], rotate: [0, 0, Math.PI / 2] }, 14),
  box(0.38, 0.006, 0.2, { at: [0, 0.035, 0.03] }),
  ...[-1, 1].flatMap(s => [-0.07, 0.13].map(z => place(new THREE.SphereGeometry(0.028, 8, 6), { at: [s * 0.225, 0.06, z] }))),
]);

/** 罠の箱。木の胴と、鉄の帯 */
export const createChestWood = () => merge([
  box(0.44, 0.24, 0.3, { at: [0, 0.12, 0] }),
  place(new THREE.CylinderGeometry(0.15, 0.15, 0.44, 14, 1, false, 0, Math.PI), {
    at: [0, 0.27, -0.02], rotate: [-0.18, 0, Math.PI / 2],
  }),
]);
export const createChestIron = () => merge([
  ...[-0.17, 0, 0.17].flatMap(x => [
    box(0.035, 0.25, 0.32, { at: [x, 0.125, 0] }),
    place(new THREE.TorusGeometry(0.152, 0.014, 5, 14, Math.PI), { at: [x, 0.265, -0.02], rotate: [0.18, Math.PI / 2, 0] }),
  ]),
  box(0.08, 0.1, 0.03, { at: [0, 0.22, 0.16] }),
]);

/** 物を載せる低い石の台 */
export const createPedestal = () => stoneMerge([
  box(0.4, 0.08, 0.4, { at: [0, 0.04, 0] }),
  lathe([[0.15, 0.08], [0.12, 0.14], [0.11, 0.36], [0.15, 0.44]], 10),
  box(0.36, 0.08, 0.36, { at: [0, 0.48, 0] }),
]);

/** 扉まわりの石の枠。原点が壁の足元で、+Z が通路 */
export const createDoorFrame = () => stoneMerge([
  ...[-1, 1].flatMap(s => [
    box(0.2, 2.2, 0.26, { at: [s * 0.76, 1.1, 0.13] }),
    box(0.28, 0.24, 0.32, { at: [s * 0.76, 0.12, 0.16] }),
    box(0.28, 0.14, 0.32, { at: [s * 0.76, 2.0, 0.16] }),
  ]),
  // 半円に並べた迫石
  ...repeat(9, i => {
    const a = ((i + 0.5) / 9) * Math.PI;
    return box(0.24, 0.255, i === 4 ? 0.36 : 0.28, {
      at: [Math.cos(a) * 0.76, 2.05 + Math.sin(a) * 0.76, i === 4 ? 0.18 : 0.14], rotate: [0, 0, a - Math.PI / 2],
    });
  }),
  box(1.8, 0.07, 0.4, { at: [0, 0.035, 0.2] }),
]);

/** 上が半円の扉の片側。side=-1 が左、1 が右。原点は蝶番の足元 */
const createLeafShape = (side: -1 | 1) => {
  const width = 0.66;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(-side * width, 0);
  shape.lineTo(-side * width, 2.05 + width);
  repeat(9, i => ((i + 1) / 9) * (Math.PI / 2)).forEach(a =>
    shape.lineTo(-side * (width - Math.sin(a) * width), 2.05 + Math.cos(a) * width)
  );
  shape.closePath();
  return shape;
};
export const createDoorWood = (side: -1 | 1) => merge([
  place(new THREE.ExtrudeGeometry(createLeafShape(side), { depth: 0.07, bevelEnabled: false })),
  // 板の継ぎ目が見えるよう、縦の桟を少し浮かせる
  ...repeat(3, i => box(0.19, 2.0, 0.02, { at: [-side * (0.12 + i * 0.21), 1.05, 0.08] })),
]);
export const createDoorIron = (side: -1 | 1) => merge([
  ...[0.35, 1.2, 2.0].flatMap(y => [
    box(0.62, 0.085, 0.02, { at: [-side * 0.32, y, 0.1] }),
    ...repeat(4, i => place(new THREE.SphereGeometry(0.02, 6, 5), { at: [-side * (0.09 + i * 0.16), y, 0.112] })),
  ]),
  ring(0.07, 0.013, { at: [-side * 0.55, 1.02, 0.13] }),
]);

/** 錠前の胴と、掛け金。原点は胴の上 */
export const createPadlock = () => merge([
  box(0.13, 0.13, 0.05, { at: [0, -0.065, 0] }),
  place(new THREE.TorusGeometry(0.042, 0.012, 6, 12, Math.PI), { at: [0, 0, 0] }),
]);

/** 隠れ場所の鉄格子の1本。先が尖っている */
export const createBar = () => merge([
  rod(0.016, 2.1, { at: [0, 1.05, 0] }, 7),
  place(new THREE.ConeGeometry(0.032, 0.13, 6), { at: [0, 2.16, 0] }),
  place(new THREE.SphereGeometry(0.028, 7, 5), { at: [0, 1.1, 0] }),
]);

/** ランタンの枠 */
export const createLanternFrame = () => merge([
  rod(0.085, 0.025, { at: [0, 0.0125, 0] }, 12),
  rod(0.07, 0.02, { at: [0, 0.035, 0] }, 12),
  ...repeat(4, i => {
    const a = ((i + 0.5) / 4) * Math.PI * 2;
    return rod(0.006, 0.18, { at: [Math.cos(a) * 0.066, 0.13, Math.sin(a) * 0.066] }, 6);
  }),
  ring(0.068, 0.005, { at: [0, 0.13, 0], rotate: [Math.PI / 2, 0, 0] }),
  rod(0.076, 0.016, { at: [0, 0.222, 0] }, 12),
  place(new THREE.ConeGeometry(0.075, 0.065, 12), { at: [0, 0.262, 0] }),
  rod(0.02, 0.03, { at: [0, 0.3, 0] }),
  ring(0.045, 0.006, { at: [0, 0.355, 0] }),
]);
export const createLanternGlass = () => place(new THREE.CylinderGeometry(0.056, 0.056, 0.17, 16, 1, true), { at: [0, 0.13, 0] });

/** 影の者の布。頭巾から裾までの回転体に、顔の側の開きを作る */
export const createCloak = () => {
  const geometry = new THREE.LatheGeometry([
    [0.46, 0], [0.38, 0.25], [0.31, 0.6], [0.26, 0.95], [0.25, 1.2], [0.27, 1.36], [0.23, 1.47], [0.13, 1.55],
    [0.145, 1.66], [0.165, 1.78], [0.15, 1.9], [0.09, 1.99], [0, 2.02],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 36);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    // 頭巾の前をくぼませて、中を暗く見せる
    const hollow = Math.max(0, 1 - Math.hypot(x / 0.12, (y - 1.76) / 0.15)) * (z > 0 ? 1 : 0);
    // 肩を張り出す
    const shoulder = Math.exp(-(((y - 1.36) / 0.13) ** 2)) * 0.35;
    position.setXYZ(i, x * (1 + shoulder), y, z * (1 - shoulder * 0.4) - hollow * 0.17);
  }
  geometry.computeVertexNormals();
  return geometry;
};

/** 細長い腕と指。原点が肩で、+Z へ伸びる */
export const createArm = () => merge([
  place(new THREE.SphereGeometry(0.075, 10, 8)),
  place(new THREE.CylinderGeometry(0.038, 0.075, 0.5, 10), { at: [0, -0.06, 0.24], rotate: [Math.PI / 2 + 0.25, 0, 0] }),
  place(new THREE.SphereGeometry(0.038, 8, 6), { at: [0, -0.12, 0.48] }),
  place(new THREE.CylinderGeometry(0.017, 0.036, 0.36, 8), { at: [0, -0.11, 0.63], rotate: [Math.PI / 2 - 0.05, 0, 0] }),
  ...repeat(4, i => {
    const spread = (i - 1.5) * 0.16;
    return merge([
      rod(0.0085, 0.16, { at: [spread * 0.32, -0.095, 0.84], rotate: [Math.PI / 2 - 0.15, 0, -spread] }, 5),
      place(new THREE.ConeGeometry(0.008, 0.16, 5), { at: [spread * 0.55, -0.135, 0.98], rotate: [Math.PI / 2 + 0.55, 0, -spread] }),
    ]);
  }),
]);

/** 縦にひだの寄った衣。裾ほどひだが深い */
const createRobe = () => {
  const robe = new THREE.LatheGeometry([
    [0.66, 1.16], [0.62, 1.5], [0.5, 2.1], [0.43, 2.8], [0.44, 3.3], [0.47, 3.65], [0.36, 3.9], [0.17, 4.05], [0.16, 4.12],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 112);
  const position = robe.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const angle = Math.atan2(z, x);
    const depth = 0.13 * Math.min(1, Math.max(0, (3.7 - y) / 1.6));
    const fold = 1 + depth * (Math.sin(angle * 13 + y * 0.5) * 0.6 + Math.sin(angle * 5 - y) * 0.4);
    position.setXYZ(i, x * fold, y, z * fold);
  }
  robe.computeVertexNormals();
  return place(robe);
};

/** 像の台座 */
export const createPlinth = () => stoneMerge([
  box(1.9, 0.3, 1.9, { at: [0, 0.15, 0] }),
  box(1.55, 0.7, 1.55, { at: [0, 0.65, 0] }),
  box(1.75, 0.16, 1.75, { at: [0, 1.08, 0] }),
], 2.5);

/** 広間の像。灯りを掲げた、顔のない人 */
export const createStatue = () => merge([
  createRobe(),
  place(new THREE.SphereGeometry(0.25, 20, 16), { at: [0, 4.33, 0], scale: [0.85, 1.15, 0.95] }),
  place(new THREE.SphereGeometry(0.3, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), { at: [0, 4.38, -0.05], scale: [0.95, 1.2, 1] }),
  // 掲げた右腕と、下ろした左腕
  place(new THREE.CylinderGeometry(0.085, 0.13, 1.1, 10), { at: [0.52, 4.2, 0.2], rotate: [0.45, 0, -0.35] }),
  place(new THREE.SphereGeometry(0.1, 10, 8), { at: [0.71, 4.72, 0.45] }),
  place(new THREE.CylinderGeometry(0.12, 0.09, 1.2, 10), { at: [-0.5, 3.2, 0.12], rotate: [-0.15, 0, -0.12] }),
]);
