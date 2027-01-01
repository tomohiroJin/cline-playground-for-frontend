/**
 * 一夜の進みに合わせて、手の音と、刻の環境の音を鳴らす。
 * 描き終わったあとに鳴らすので、手の受け付けと画面は待たせない。
 */
import { useEffect, useRef } from 'react';
import { closenessOf, cuesBetween } from '../../application/night-sound';
import type { NightSound } from '../../application/night-sound';
import type { Session } from '../../application/session';
import type { HourBoard } from '../../domain/hour-board';

export const useNightCues = (sound: NightSound, board: HourBoard, session: Session, isSongArmed: boolean): void => {
  const heard = useRef({ session, isSongArmed });
  useEffect(() => {
    const previous = heard.current;
    heard.current = { session, isSongArmed };
    cuesBetween(previous.session, session).forEach(sound.play);
    if (isSongArmed && !previous.isSongArmed) sound.play('chant');
  }, [sound, session, isSongArmed]);

  // 遊んでいるあいだだけ敷く。刻を生き延びたとき、見つかったとき、夜明けには止める
  const hour = session.game.status === 'playing' ? board.hour : undefined;
  const closeness = closenessOf(board, session.game);
  useEffect(() => sound.setAmbience(hour, closeness), [sound, hour, closeness]);
  useEffect(() => () => sound.setAmbience(undefined, 0), [sound]);
};
