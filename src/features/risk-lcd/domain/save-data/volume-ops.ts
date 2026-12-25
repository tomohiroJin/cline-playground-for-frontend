/** 音量の最大の段階。0 は消音 */
export const MAX_VOLUME = 3;

/** 保存値を音量の段階に直す。無い値・壊れた値は最大にする */
export function normalizeVolume(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_VOLUME
    ? value
    : MAX_VOLUME;
}

/** 音量を1段下げる。消音の次は最大に戻る */
export function nextVolume(volume: number): number {
  return volume <= 0 ? MAX_VOLUME : volume - 1;
}
