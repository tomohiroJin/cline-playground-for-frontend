/**
 * 盤の地の絵（刻ごとの暗い墨絵）。どれも盤面いっぱいの正方形で、橋だけは1マスぶん。
 * 飾りなので代わりの文は無い（マスの地形は、マスの aria-label が言う）。
 */
import type { HourId } from '../domain/rules';
import floorBoar from '../assets/images/floor-boar.webp';
import floorBridge from '../assets/images/floor-bridge.webp';
import floorOx from '../assets/images/floor-ox.webp';
import floorRat from '../assets/images/floor-rat.webp';
import floorRiver from '../assets/images/floor-river.webp';
import floorTiger from '../assets/images/floor-tiger.webp';

export const FLOOR_ART: Readonly<Record<HourId, string>> = { boar: floorBoar, rat: floorRat, ox: floorOx, tiger: floorTiger };

/** 絵の明るさの倍率。道でない地面に重ねる層も含めて、平均が絵の無い盤面の地（黒 #2b2b2b）を超えないようにする（超えると、札と朱が読みにくくなる） */
export const FLOOR_BRIGHTNESS: Readonly<Record<HourId, number>> = { boar: 1.4, rat: 1.55, ox: 1.35, tiger: 0.95 };

export const RIVER_ART = floorRiver;
export const BRIDGE_ART = floorBridge;

/** その刻の盤面に要る絵。1枚でも欠けたら、その刻は絵の無い盤面にする */
export const FLOOR_SOURCES: Readonly<Record<HourId, ReadonlyArray<string>>> = {
  boar: [floorBoar],
  rat: [floorRat],
  ox: [floorOx, floorRiver, floorBridge],
  tiger: [floorTiger],
};
