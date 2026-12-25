// 描画の間隔から、レースを何回進めるかを決める
//
// 1回の更新は 1/60 秒分として作ってある。描画のたびに1回進めると、更新の速い画面ほど
// 車が速くなるので、呼ぶ回数を1秒60回にそろえる。

/** 更新1回分の時間（ms） */
const STEP_MS = 1000 / 60;
/** 1回の描画で進める時間の上限（ms）。裏のタブから戻った時に、止まっていた分をまとめて進めない */
const MAX_FRAME_MS = 100;
/** 60Hz の画面とみなす間隔のずれ（ms） */
const NEAR_60HZ_MS = 1;
/** 次の更新をこの分だけ早めてよい（ms）。間隔が少し短かった描画で、更新が抜けるのを防ぐ */
const EARLY_MS = 4;

export interface FrameSteps {
  /** 進める回数 */
  readonly steps: number;
  /** 上限を超えたので進めなかった時間（ms） */
  readonly skippedMs: number;
}

export interface FrameStepper {
  /** 描画のたびに、その時刻（ms）を渡す */
  advance(now: number): FrameSteps;
}

export const createFrameStepper = (): FrameStepper => {
  let last: number | null = null;
  /** まだ進めていない時間。早めに進めた時は負になる */
  let rest = 0;

  return {
    advance(now) {
      if (last === null) {
        last = now;
        return { steps: 1, skippedMs: 0 };
      }
      const elapsed = Math.max(0, now - last);
      last = Math.max(last, now);
      const used = Math.min(elapsed, MAX_FRAME_MS);
      rest += used;
      // 59.94Hz のような画面で、わずかな差がたまって0回や2回になる描画ができないよう、ずれを 0 へ近づける
      if (Math.abs(used - STEP_MS) <= NEAR_60HZ_MS) rest = (rest + STEP_MS) / 2;
      const steps = Math.max(0, Math.floor((rest + EARLY_MS) / STEP_MS));
      rest -= steps * STEP_MS;
      return { steps, skippedMs: elapsed - used };
    },
  };
};
