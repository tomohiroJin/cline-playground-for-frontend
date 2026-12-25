/**
 * 処理時間の計測と表示（開発モードか URL の `?perf=1` で有効）
 */
import { PerfProbe, type PerfSnapshot } from '../../infrastructure/device/perf-probe';
import { CANVAS_FONTS } from '../renderer/canvas-fonts';

export type PerfOverlay = {
  probe: PerfProbe;
  /** このフレームの計測を締めて、画面の左上に重ねて描く */
  draw: (ctx: CanvasRenderingContext2D) => void;
};

const isPerfEnabled = (): boolean =>
  process.env.NODE_ENV === 'development'
  || (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('perf'));

const formatMs = (value: number): string => value.toFixed(1);

const drawSnapshot = (ctx: CanvasRenderingContext2D, { p50, p95, p99, ...snap }: PerfSnapshot): void => {
  ctx.fillText(`p50 total: ${formatMs(p50.total)}ms  phy:${formatMs(p50.physics)} ai:${formatMs(p50.ai)} ren:${formatMs(p50.render)}`, 8, 30);
  ctx.fillText(`p95 total: ${formatMs(p95.total)}ms`, 8, 44);
  ctx.fillText(`p99 total: ${formatMs(p99.total)}ms`, 8, 58);
  ctx.fillText(`TBT: ${snap.tbt.toFixed(0)}ms  LT: ${snap.longTaskCount}`, 8, 72);
  ctx.fillText(`DPR: ${snap.devicePixelRatio}`, 8, 86);
  if (snap.heapUsed !== undefined) {
    ctx.fillText(`Heap: ${snap.heapUsed}MB`, 8, 100);
  }
};

/** 計測が有効なら、計測を始めて返す */
export const createPerfOverlay = (): PerfOverlay | null => {
  if (!isPerfEnabled()) return null;
  const probe = new PerfProbe();
  probe.attachLongTaskObserver();
  let frameCount = 0;
  let lastTime = performance.now();
  let fps = 0;

  return {
    probe,
    draw: ctx => {
      frameCount++;
      const now = performance.now();
      if (now - lastTime >= 1000) {
        fps = frameCount;
        frameCount = 0;
        lastTime = now;
      }
      probe.commit();
      const snapshot = probe.snapshot();
      ctx.save();
      ctx.fillStyle = '#0f0';
      ctx.font = CANVAS_FONTS.debugInfo;
      ctx.fillText(`FPS: ${fps}`, 8, 16);
      if (snapshot.sampleCount > 30) drawSnapshot(ctx, snapshot);
      ctx.restore();
      // E2E の計測で読む
      (window as unknown as { __ahPerfSnapshot?: PerfSnapshot }).__ahPerfSnapshot = snapshot;
    },
  };
};
