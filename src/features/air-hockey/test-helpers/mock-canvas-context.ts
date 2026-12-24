/**
 * Canvas 2D コンテキストのモック
 *
 * 描画命令の呼び出しと、塗る瞬間の色・透明度を記録する。
 */
export type DrawRecord = { method: string; args: unknown[]; fillStyle: unknown; globalAlpha: number };

export type MockCanvasContext = {
  ctx: CanvasRenderingContext2D;
  records: DrawRecord[];
  /** 指定した命令の呼び出しだけを返す */
  callsOf: (method: string) => DrawRecord[];
  /** 描いた文字を順番に返す */
  texts: () => string[];
};

const METHODS = [
  'fillRect', 'strokeRect', 'beginPath', 'moveTo', 'lineTo', 'arc', 'ellipse', 'roundRect',
  'fill', 'stroke', 'save', 'restore', 'translate', 'scale', 'fillText',
] as const;

export const createMockCanvasContext = (): MockCanvasContext => {
  const records: DrawRecord[] = [];
  const target: Record<string, unknown> = {
    fillStyle: '',
    globalAlpha: 1,
    measureText: (text: string) => ({ width: text.length * 10 }),
    createLinearGradient: () => ({ addColorStop: jest.fn() }),
    createRadialGradient: () => ({ addColorStop: jest.fn() }),
  };
  for (const method of METHODS) {
    target[method] = (...args: unknown[]) => {
      records.push({ method, args, fillStyle: target.fillStyle, globalAlpha: target.globalAlpha as number });
    };
  }
  const callsOf = (method: string) => records.filter(r => r.method === method);
  return {
    ctx: target as unknown as CanvasRenderingContext2D,
    records,
    callsOf,
    texts: () => callsOf('fillText').map(r => String(r.args[0])),
  };
};
