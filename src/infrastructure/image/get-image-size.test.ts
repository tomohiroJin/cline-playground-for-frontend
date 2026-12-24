import { getImageSize } from './get-image-size';

describe('getImageSize', () => {
  const originalImage = global.Image;

  /** 生成すると、読み込みの成功か失敗を次のタイミングで通知する Image に差し替える */
  const stubImage = (result: 'load' | 'error'): void => {
    class StubImage {
      onload = (): void => {};
      onerror = (): void => {};
      src = '';
      width = 100;
      height = 200;

      constructor() {
        void Promise.resolve().then(() => (result === 'load' ? this.onload() : this.onerror()));
      }
    }
    global.Image = StubImage as unknown as typeof Image;
  };

  afterEach(() => {
    global.Image = originalImage;
  });

  it('画像の元のサイズを返す', async () => {
    stubImage('load');

    await expect(getImageSize('dummy.webp')).resolves.toEqual({ width: 100, height: 200 });
  });

  it('読み込みに失敗したらエラーにする', async () => {
    stubImage('error');

    await expect(getImageSize('invalid.webp')).rejects.toThrow('画像の読み込みに失敗しました');
  });
});
