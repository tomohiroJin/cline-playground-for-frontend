// ポーズ中は進まないゲーム内時計

export interface GameClock {
  /** ポーズの状態を伝える。毎フレーム呼んでよい */
  setPaused(paused: boolean, realNow: number): void;
  /** 進めなかった時間（ms）を除く。止めている間は、もう進んでいないので何もしない */
  skip(ms: number): void;
  /** 止めていた分を除いた時刻（ms） */
  now(realNow: number): number;
}

/** ゲーム内時計の生成。止めるまでは実時刻と同じ値を返す */
export const createGameClock = (): GameClock => {
  let pausedTotal = 0;
  let pausedAt: number | null = null;

  return {
    setPaused(paused, realNow) {
      if (paused && pausedAt === null) {
        pausedAt = realNow;
      } else if (!paused && pausedAt !== null) {
        pausedTotal += realNow - pausedAt;
        pausedAt = null;
      }
    },
    skip(ms) {
      if (pausedAt === null) pausedTotal += ms;
    },
    now: (realNow) => (pausedAt ?? realNow) - pausedTotal,
  };
};
