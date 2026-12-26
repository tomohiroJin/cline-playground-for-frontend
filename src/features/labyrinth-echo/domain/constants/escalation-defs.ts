/**
 * 迷宮の残響 - 残響圧エスカレーション定数
 *
 * 残響圧（Echo Pressure）1レベルあたりの難易度増分を定義する。
 */
import { ECHO_DEPTH_MAX } from '../services/echo-service';

/** 選択可能な最大残響圧（echoDepth の上限に一致） */
export const PRESSURE_MAX = ECHO_DEPTH_MAX;

/** 圧1レベルあたりの dmgMult 増分 */
export const DMG_MULT_PER_LEVEL = 0.05;

/** この圧から、受ける損失が揺らぐ（同じ選択でも結果の重さが毎回変わる） */
export const SWING_FROM_PRESSURE = 4;

/** 損失の揺らぎの幅（0.3 なら 0.7〜1.3 倍） */
export const SWING_RANGE = 0.3;

/** 知見（アンロック）の数値効果が残る割合。圧0から順に並べる */
export const UNLOCK_RETENTION: readonly number[] = Object.freeze([1, 1, 1, 1, 0.75, 0.55, 0.35]);

/** この圧から、知見で得た「二度目の命」が働かなくなる（継承で得たものは残る） */
export const SECOND_LIFE_SLEEPS_FROM_PRESSURE = 6;
