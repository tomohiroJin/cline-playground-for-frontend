/** タイマー状態 */
export const TimerState = {
  IDLE: 'idle',
  RUNNING: 'running',
  PAUSED: 'paused',
  STOPPED: 'stopped',
} as const;

export type TimerStateValue = (typeof TimerState)[keyof typeof TimerState];

/** ゲームタイマー */
export interface GameTimer {
  state: TimerStateValue;
  startTime: number;
  pausedTime: number;
  totalPausedDuration: number;
}
