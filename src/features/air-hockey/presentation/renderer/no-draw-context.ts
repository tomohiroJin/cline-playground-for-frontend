/**
 * 何も描かない Canvas のコンテキスト
 *
 * 画面の更新が遅く、1回の更新で試合を2回以上進めるとき、途中の分の描画を省くために使う。
 * 本物に描くと、描画の重い端末ほど余計に遅くなってしまう。
 */
const noop = (): void => {};
const gradient = { addColorStop: noop };

const methods: Partial<Record<string | symbol, () => unknown>> = {
  createLinearGradient: () => gradient,
  createRadialGradient: () => gradient,
  measureText: () => ({ width: 0 }),
};

export const NO_DRAW_CONTEXT = new Proxy({}, {
  get: (_target, name) => methods[name] ?? noop,
  set: () => true,
}) as CanvasRenderingContext2D;
