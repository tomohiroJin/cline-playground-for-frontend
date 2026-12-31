import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { ROSTER } from '../domain/roster';
import { ENDING_SCENES, INTERLUDES, INTRO_SCENES } from '../domain/stories';
import { findPainting, PAINTING_SIZE, SCENE_SIZE } from './images';

const IMAGE_DIR = join(__dirname, '../assets/images');
const SCENE_IDS = [...INTRO_SCENES, ...INTERLUDES.map(({ scene }) => scene), ...ENDING_SCENES].map(({ image }) => image);

/** 1枚の大きさの上限。目安の 90KB（story-brushup.md 4章）に、少しだけ余裕を持たせる */
const MAX_IMAGE_BYTES = 95_000;

/** WebP（VP8 の非可逆形式）の幅と高さを、ファイルの頭から読む */
const readWebpSize = (file: string) => {
  const bytes = readFileSync(join(IMAGE_DIR, file));
  return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
};

describe('絵のファイル', () => {
  it('名簿の12体と9つの場面の絵が、過不足なくそろっている', () => {
    const expected = [...ROSTER.map(({ id }) => `yokai-${id}.webp`), ...SCENE_IDS.map((id) => `${id}.webp`)];

    expect(readdirSync(IMAGE_DIR).sort()).toEqual(expected.sort());
  });

  it('どの絵も、1枚 95KB 以下である', () => {
    expect(readdirSync(IMAGE_DIR).filter((file) => statSync(join(IMAGE_DIR, file)).size > MAX_IMAGE_BYTES)).toEqual([]);
  });

  it('先に取る場所の縦横の比が、絵と合っている（読み込んでも位置が動かず、絵も切れない）', () => {
    const mismatched = readdirSync(IMAGE_DIR).filter((file) => {
      const expected = file.startsWith('yokai-') ? PAINTING_SIZE : SCENE_SIZE;
      const actual = readWebpSize(file);
      return Math.abs(actual.width / actual.height - expected.width / expected.height) > 0.01;
    });

    expect(mismatched).toEqual([]);
  });

  it('12体の絵のどれにも、代わりの文がある', () => {
    expect(ROSTER.filter(({ id }) => (findPainting(id)?.alt ?? '') === '')).toEqual([]);
  });
});
