/** 初めての夜の案内の文。知らせの行に1行で収まる長さにする（盤面を動かさない） */
import type { Approach } from '../domain/first-night';
import { YOKAI_FUDA } from './yokai-fuda';

export const describeApproach = (approach: Approach): string => {
  if (approach.kind === 'near') return `「${YOKAI_FUDA[approach.yokai]}」の隣で手を終えると、形を覚える`;
  const reason = approach.yokai === undefined ? '' : `${YOKAI_FUDA[approach.yokai]}は、歌がないと寄れない。`;
  return `${reason}やり過ごして、うしろを待つ`;
};

/** 3手先の見方。操作が違うので、マウスとタッチで言い分ける */
export const LOOK_AHEAD_GUIDES = {
  mouse: '札にマウスを乗せると、3手先まで見える',
  touch: '札を長押しすると、3手先まで見える',
} as const;
