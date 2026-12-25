// 鋭い角の壁から抜け出せることのテスト
//
// 角の外へ飛び出すと、いちばん近い点は角の頂点になる。戻す向きを手前の区間から
// 決めていたため、同じ壁へ何度も当たり続けていた（以前の「既知の不具合」1）。

import { COURSES } from '../../domain/track/course';
import { getTrackInfo } from '../../domain/track/track';
import { getCourseEffect, getSegmentFriction, getSegmentSpeedModifier } from '../../domain/track/course-effect';
import { movePlayer } from '../../domain/player/player';
import { createPlayers } from '../../domain/player/player-factory';
import { PLAYER } from '../../domain/player/constants';
import { GAME } from '../../domain/race/constants';
import { normalizeAngle } from '../../domain/shared/math-utils';

const W = GAME.TRACK_WIDTH;

/** 走っている区間の向きへ舵を切り続ける運転で、進めなかった時間の最長（秒）を測る */
const longestStuckSec = (courseIndex: number, baseSpeed: number): number => {
  const course = COURSES[courseIndex];
  const pts = course.points;
  const effect = getCourseEffect(course.deco);
  const angle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
  let p = createPlayers('solo', pts[0], angle, ['', ''], ['', ''])[0];
  let lastSeg = getTrackInfo(p.x, p.y, pts, W).seg;
  let progress = 0, best = 0, since = 0, worst = 0;

  for (let frame = 0; frame < 60 * 60; frame++) {
    const info = getTrackInfo(p.x, p.y, pts, W);
    const diff = normalizeAngle(info.dir - p.angle);
    const steering = Math.abs(diff) < 0.05 ? 0 : Math.sign(diff) * PLAYER.TURN_RATE;
    const speed = baseSpeed * getSegmentFriction(effect, info.seg, pts.length, info.dist, W)
      + getSegmentSpeedModifier(effect, info.seg, pts.length);
    p = movePlayer({ ...p, angle: p.angle + steering }, speed, pts, W, { steering }).player;

    const seg = getTrackInfo(p.x, p.y, pts, W).seg;
    const half = pts.length / 2;
    progress += ((seg - lastSeg + half + pts.length) % pts.length) - half;
    lastSeg = seg;
    if (progress > best) { best = progress; since = 0; } else { since++; }
    worst = Math.max(worst, since);
  }
  return worst / 60;
};

describe('鋭い角からの脱出', () => {
  it.each([
    ['シティ・ゆっくり', 1, 2.2],
    ['シティ・ふつう', 1, 3.2],
    ['シティ・はやい', 1, 4.5],
    ['ハイウェイ・ふつう', 7, 3.2],
    ['ハイウェイ・はやい', 7, 4.5],
  ])('%s で、同じ壁に当たり続けない', (_name, course, speed) => {
    expect(longestStuckSec(course, speed)).toBeLessThan(5);
  });
});
