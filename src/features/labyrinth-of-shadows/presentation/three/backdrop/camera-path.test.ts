import { CONTENT } from '../../../domain/content';
import { ABYSS_RADIUS, BARS_X, poseAt } from './camera-path';

describe('物語の場面のカメラ', () => {
  test.each(['intro', 'victory', 'gameover', 'timeout'] as const)('%s は、文の行ごとに違う見え方をする', scene => {
    const poses = CONTENT.stories[scene].map((_, i) => JSON.stringify(poseAt(scene, i)));
    expect(new Set(poses).size).toBe(poses.length);
  });

  test('範囲の外の行は、端の見え方で止まる', () => {
    expect(poseAt('victory', 99)).toBe(poseAt('victory', 5));
    expect(poseAt('title', -1)).toBe(poseAt('title', 0));
  });

  test('導入は床から起き上がって、格子の手前まで進む', () => {
    const [first, last] = [poseAt('intro', 0), poseAt('intro', 5)];
    expect(first.at[1]).toBeLessThan(0.4);
    expect(last.at[1]).toBeCloseTo(1.5);
    expect(last.at[0]).toBeLessThan(BARS_X);
  });

  test('結末は扉の奥から縦穴の縁へ出て、最後にはるか下を見る', () => {
    expect(poseAt('victory', 0).at[2]).toBeGreaterThan(ABYSS_RADIUS);
    expect(poseAt('victory', 4).at[2]).toBeLessThan(ABYSS_RADIUS);
    expect(poseAt('victory', 4).look[1]).toBeLessThan(-30);
  });
});
