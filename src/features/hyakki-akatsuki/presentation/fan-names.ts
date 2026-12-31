/** 屏風の扇の数え方。右端が一番目 */
import { yokaiIndexOf } from '../domain/yokai';
import type { YokaiId } from '../domain/yokai';

export const ORDINALS = [...'一二三四五六七八九十', '十一', '十二'] as const;

export const fanNameOf = (yokai: YokaiId): string => `${ORDINALS[yokaiIndexOf(yokai)]}番目の扇`;
