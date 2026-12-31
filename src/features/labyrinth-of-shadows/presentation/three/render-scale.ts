import { CONFIG } from '../../domain/config';

/** 描画の倍率の上限と下限 */
const MAX_SCALE = 1.5;
const MIN_SCALE = 0.5;
/** 1フレームに塗る画素の上限。900×560 を上限の倍率で描いたときと同じ量にする */
const MAX_PIXELS = CONFIG.render.width * CONFIG.render.height * MAX_SCALE ** 2;

/** 画面の大きさから描画の倍率を決める。広い画面では、塗る画素が増えすぎないよう粗くする */
export const chooseRenderScale = (width: number, height: number, devicePixelRatio: number): number =>
  Math.max(MIN_SCALE, Math.min(devicePixelRatio, MAX_SCALE, Math.sqrt(MAX_PIXELS / (width * height))));
