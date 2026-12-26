import { calculateStageLayout } from './stage-layout';

describe('calculateStageLayout', () => {
  it.each([
    ['PC', 1280, 720],
    ['縦の低い画面', 844, 390],
    ['スマートフォン', 390, 844],
    ['小さいスマートフォン', 360, 640],
    ['タブレット', 768, 1024],
  ])('%s でも、舞台と操作部の全体が画面に収まること', (_name, width, height) => {
    const layout = calculateStageLayout(width, height);
    expect(800 * layout.scale).toBeLessThanOrEqual(width + 0.001);
    expect(layout.height * layout.scale).toBeLessThanOrEqual(height + 0.001);
  });

  it('縦長の画面では、操作部を舞台の下に出して自機に重ねないこと', () => {
    const layout = calculateStageLayout(390, 844);
    expect(layout.controlsTop).toBe(1000);
    expect(layout.isControlsBelow).toBe(true);
    // 主なボタンが指で押せる大きさになる
    expect(layout.controlsHeight * layout.scale).toBeGreaterThan(110);
  });

  it('横長の画面では、操作部を舞台の下の端に重ねること', () => {
    expect(calculateStageLayout(1280, 720)).toEqual({
      scale: 0.72, height: 1000, controlsTop: 760, controlsHeight: 240, isControlsBelow: false,
    });
  });

  it('大きい画面でも、元の大きさより広げないこと', () => {
    expect(calculateStageLayout(2560, 1440).scale).toBe(1);
  });
});
