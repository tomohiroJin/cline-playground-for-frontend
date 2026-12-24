/**
 * ゲームパッド接続/切断トースト描画のテスト
 */
import { drawToastOnCanvas } from './toast-renderer';
import { createMockCanvasContext } from '../../test-helpers/mock-canvas-context';
import type { GamepadToast } from '../../domain/types';

const toast = (message: string): GamepadToast => ({ message, timestamp: 1000 }) as GamepadToast;

const draw = (value: GamepadToast | undefined, now: number) => {
  const canvas = createMockCanvasContext();
  drawToastOnCanvas(canvas.ctx, value, now, 600, 1200);
  return canvas;
};

describe('drawToastOnCanvas', () => {
  it('トーストが無ければ何も描かない', () => {
    expect(draw(undefined, 1000).records).toHaveLength(0);
  });

  it('文字の幅に余白を足した背景と、中央の文字を描く', () => {
    const canvas = draw(toast('接続'), 1000);
    // 文字幅 20 + 左右の余白 20 ずつ
    expect(canvas.callsOf('roundRect')[0].args).toEqual([270, 1083, 60, 34, 8]);
    expect(canvas.callsOf('fillText')[0].args).toEqual(['接続', 300, 1100]);
  });

  it('接続は緑、切断は赤の背景になる', () => {
    expect(draw(toast('接続しました'), 1000).callsOf('fill')[0].fillStyle).toBe('rgba(0, 128, 0, 0.8)');
    expect(draw(toast('切断しました'), 1000).callsOf('fill')[0].fillStyle).toBe('rgba(128, 0, 0, 0.8)');
  });

  it('2500ms までは不透明で、そこから薄くなる', () => {
    expect(draw(toast('接続'), 3499).callsOf('fill')[0].globalAlpha).toBe(1);
    expect(draw(toast('接続'), 3800).callsOf('fill')[0].globalAlpha).toBeCloseTo(0.4);
  });

  it('3000ms 経つと描かない', () => {
    expect(draw(toast('接続'), 4000).records).toHaveLength(0);
  });
});
