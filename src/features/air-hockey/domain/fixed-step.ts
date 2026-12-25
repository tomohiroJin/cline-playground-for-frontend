/**
 * 固定刻み: 画面の更新回数に関わらず、試合を1秒60回の割合で進める
 */

/** 1回に進める時間（ms） */
export const STEP_MS = 1000 / 60;

/** 1回の画面更新で進める上限（15Hz 相当。タブが裏から戻ったときなどの、たまった分は捨てる） */
export const MAX_STEPS_PER_FRAME = 4;

/** 更新間隔がこの差に収まれば、60Hz の画面とみなす（ms。72Hz や 75Hz は含まない幅） */
const SNAP_TOLERANCE_MS = 2;

/** この分だけ早くても1回進める（ms。120Hz で2回に1回のタイミングが、時計の揺れで変わらない幅） */
const EARLY_TOLERANCE_MS = STEP_MS / 4;

/**
 * 画面更新の時刻を渡すと、進める回数を返す関数を作る
 *
 * 60Hz の画面では毎回ちょうど1回になる。そのまま時間を足していくと、
 * 時計の揺れやわずかなずれ（59.94Hz など）で0回や2回が混ざり、がたつく。
 */
export const createFixedStepper = (): ((timestamp: number) => number) => {
  let last: number | null = null;
  let remainder = 0;

  return timestamp => {
    if (last === null) {
      last = timestamp;
      return 1;
    }
    const elapsed = Math.max(0, timestamp - last);
    last = timestamp;

    if (Math.abs(elapsed - STEP_MS) <= SNAP_TOLERANCE_MS) {
      // 60Hz の画面では、揺れで出た小さな端数を持ち越さない
      if (Math.abs(remainder) <= EARLY_TOLERANCE_MS) remainder = 0;
      remainder += STEP_MS;
    } else {
      remainder += elapsed;
    }

    const steps = Math.floor((remainder + EARLY_TOLERANCE_MS) / STEP_MS);
    if (steps > MAX_STEPS_PER_FRAME) {
      remainder = 0;
      return MAX_STEPS_PER_FRAME;
    }
    remainder -= steps * STEP_MS;
    return steps;
  };
};
