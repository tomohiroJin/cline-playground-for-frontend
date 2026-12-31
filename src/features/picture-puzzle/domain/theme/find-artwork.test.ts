import { findArtwork, getArtworkTitle } from './find-artwork';

describe('作品名の引き当て', () => {
  it('作品の ID から、収蔵目録と同じ作品名を返す', () => {
    expect(getArtworkTitle('snowy_mountain_ukiyoe')).toBe('雪山の浮世絵風イラスト');
  });

  it('一覧に無い作品は、記録にある名前のまま返す', () => {
    expect(findArtwork('my_photo')).toBeUndefined();
    expect(getArtworkTitle('my_photo')).toBe('my_photo');
  });
});
