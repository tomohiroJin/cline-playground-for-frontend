import { canShowEnemy, graspPose } from './grasp-pose';

describe('本物の影を描くか', () => {
  test.each([
    ['捕まった直後のそばの影', 1, 0.9, true, false],
    ['捕まった直後の遠くの影', 5, 0.9, true, true],
    ['しばらくして、体が重なった影', 0.4, 0, true, false],
    ['しばらくして、離れた影', 1.2, 0, true, true],
    ['襲ってくる影', 0.4, 0, false, true],
  ])('%s', (_name, distance, hurt, isInvincible, expected) => {
    expect(canShowEnemy(distance, hurt, isInvincible)).toBe(expected);
  });
});

describe('捕まった瞬間に迫る影', () => {
  test('傷を受けていなければ出ない', () => {
    expect(graspPose(0)).toBeNull();
  });

  test('いったん目の前まで迫り、それから離れていく', () => {
    const distances = [1, 0.75, 0.3].map(hurt => graspPose(hurt)!.distance);
    expect(distances[1]).toBeLessThan(distances[0]);
    expect(distances[2]).toBeGreaterThan(distances[1]);
  });
});
