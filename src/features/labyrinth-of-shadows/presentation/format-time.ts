/** 秒数を「分:秒」に整える */
export const formatTime = (sec: number) =>
  Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
