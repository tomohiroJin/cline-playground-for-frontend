import { getGlowSprite } from './sprite-sculptor';
import { STELE_ACTIVE_SPRITE, STELE_DONE_SPRITE } from './survey-sprites';

it('調べ終えた石碑は、形が同じで光だけが消える', () => {
  expect(getGlowSprite(STELE_ACTIVE_SPRITE)).toBeDefined();
  expect(getGlowSprite(STELE_DONE_SPRITE)).toBeUndefined();
  const shape = (pixels: number[][]) => pixels.map(row => row.map(color => color !== 0));
  expect(shape(STELE_DONE_SPRITE.pixels)).toEqual(shape(STELE_ACTIVE_SPRITE.pixels));
});
