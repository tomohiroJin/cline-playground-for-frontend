/** 開幕に出す1行の「今夜の当て」。夜の終わりの「次の夜の当て」（NextAim）と同じ扇を指す */
import type { AkatsukiRecord } from '../application/record';
import { FAN_HINTS, nextAimOf } from '../domain/hints';
import type { SongNeed } from '../domain/hints';
import { HOUR_RULES } from '../domain/rules';
import { describeBestNight, goalOf } from './best-night-text';
import { fanNameOf } from './fan-names';

const SONG_NOTES: Readonly<Record<SongNeed, string>> = {
  never: '歌はなくても寄れる',
  sometimes: '歌のいる夜もある',
  always: '歌わねば寄れない',
};

export const openingAimOf = ({ seen, bestNight }: AkatsukiRecord): string => {
  const aim = nextAimOf(seen);
  if (aim === undefined) return `${goalOf(bestNight)}${bestNight ? describeBestNight(bestNight) : ''}`;
  const { hours, song } = FAN_HINTS[aim];
  return `今夜の当て ― ${fanNameOf(aim)}。${HOUR_RULES[hours[0]].name}の刻、${SONG_NOTES[song]}`;
};
