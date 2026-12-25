// ============================================================================
// Deep Sea Interceptor - 更新の回数の調整
// ============================================================================

/** 1回の更新で進む時間（ms）。ゲームの速さは1秒60回の更新で決めてある */
export const UPDATE_INTERVAL_MS = 1000 / 60;

/** 1回の描画で行う更新の上限。15fps より遅い画面では、残りの時間を捨てる */
export const MAX_UPDATES_PER_FRAME = 4;

/** たまった時間がこの割合を超えたら、1回目の更新を行う */
const FIRST_UPDATE_THRESHOLD = 0.1;

/** 更新した後も、たまった時間がこの割合を超えていたら、続けて更新する */
const EXTRA_UPDATE_THRESHOLD = 0.9;

/** 始まりのずれ。120Hz のときに、更新する描画としない描画の境目から離しておく */
const INITIAL_BACKLOG_MS = -0.15 * UPDATE_INTERVAL_MS;

export interface FramePlan {
  /** この描画で行う更新の回数 */
  updates: number;
  /** 進めずに捨てた時間（ms） */
  skippedMs: number;
}

/**
 * 描画の時刻から、行う更新の回数を決める関数を作る
 *
 * 描画の速さによらず、平均で1秒60回にそろえる。1回目と2回目以降で境目を変えてあるので、
 * 60Hz の画面では時計が数ミリ秒揺れても、0回や2回にならず1回ずつ進む。
 */
export const createFramePacer = (): ((timestamp: number) => FramePlan) => {
  let previous: number | undefined;
  let backlog = INITIAL_BACKLOG_MS;

  return timestamp => {
    if (previous === undefined) {
      previous = timestamp;
      return { updates: 1, skippedMs: 0 };
    }
    backlog += timestamp - previous;
    previous = timestamp;

    let updates = 0;
    while (updates < MAX_UPDATES_PER_FRAME) {
      const threshold = updates === 0 ? FIRST_UPDATE_THRESHOLD : EXTRA_UPDATE_THRESHOLD;
      if (backlog <= threshold * UPDATE_INTERVAL_MS) break;
      backlog -= UPDATE_INTERVAL_MS;
      updates++;
    }

    if (backlog <= EXTRA_UPDATE_THRESHOLD * UPDATE_INTERVAL_MS) return { updates, skippedMs: 0 };
    const skippedMs = backlog - INITIAL_BACKLOG_MS;
    backlog = INITIAL_BACKLOG_MS;
    return { updates, skippedMs };
  };
};
