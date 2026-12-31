/** 描画が遅い端末で、画質を段階的に下げるための判断 */

import type { StoneDetail } from './stone-material';

export type QualityLevel = 'high' | 'medium' | 'low';

export interface QualitySettings {
  /** ランタンの影を落とすか */
  readonly shadows: boolean;
  /** 画面の大きさから決めた描画倍率に、さらに掛ける値 */
  readonly renderScale: number;
  /** 漂う塵の数 */
  readonly dustCount: number;
  /** 石の細かさ */
  readonly stone: StoneDetail;
  /** 粒状感や色ずれなど、仕上げの細かい効果を使うか */
  readonly fineEffects: boolean;
}

export const QUALITY_LEVELS: Record<QualityLevel, QualitySettings> = {
  high: { shadows: true, renderScale: 1, dustCount: 500, stone: 'relief', fineEffects: true },
  medium: { shadows: false, renderScale: 0.8, dustCount: 250, stone: 'grain', fineEffects: true },
  low: { shadows: false, renderScale: 0.6, dustCount: 80, stone: 'plain', fineEffects: false },
};

const NEXT_LOWER: Record<QualityLevel, QualityLevel> = { high: 'medium', medium: 'low', low: 'low' };

/** この間隔（ms）を超えるフレームを「遅い」とみなす。約38fps */
const SLOW_FRAME_MS = 26;
/** 判断に使う時間の長さ（ms） */
const WINDOW_MS = 1500;
/** 遅いフレームがこの割合を超えたら下げる */
const SLOW_RATIO = 0.6;
/** 始まりと切り替えの直後は、準備で遅くなるので数えない（ms） */
const SETTLE_MS = 1000;

/** 1フレームの間隔を渡し続けると、今の段階を返す。下げるだけで、上げない */
export const createQualityGovernor = (initial: QualityLevel = 'high') => {
  let level = initial;
  let settle = SETTLE_MS;
  let elapsed = 0;
  let frames = 0;
  let slow = 0;

  const restartWindow = () => {
    elapsed = 0;
    frames = 0;
    slow = 0;
  };

  return {
    level: (): QualityLevel => level,
    sample: (frameMs: number): QualityLevel => {
      if (settle > 0) {
        settle -= frameMs;
        return level;
      }
      elapsed += frameMs;
      frames++;
      if (frameMs > SLOW_FRAME_MS) slow++;
      if (elapsed < WINDOW_MS) return level;
      if (slow / frames > SLOW_RATIO && level !== 'low') {
        level = NEXT_LOWER[level];
        settle = SETTLE_MS;
      }
      restartWindow();
      return level;
    },
  };
};

/** URL の ?quality=high などで決めた画質。無いか、知らない値なら undefined */
export const readFixedQuality = (search: string): QualityLevel | undefined => {
  const value = new URLSearchParams(search).get('quality');
  return value !== null && Object.hasOwn(QUALITY_LEVELS, value) ? (value as QualityLevel) : undefined;
};
