import { render, screen, within } from '@testing-library/react';
import { TitleScreen } from './TitleScreen';

describe('TitleScreen', () => {
  it.each([
    ['PC', false, /Z 加速/],
    ['モバイル', true, /ACCEL 加速/],
  ])('%s でも、速度帯の規則と操作を読めること', (_name, isMobile, control) => {
    render(<TitleScreen hiScore={0} isMobile={isMobile} />);
    const guide = within(screen.getByRole('region', { name: '遊び方' }));
    expect(guide.getByText(control)).toBeInTheDocument();
    for (const rule of [/小さい穴に落ちる/, /敵を倒せる/, /敵に触れるとミス/, /速度8以上で坂を続けて下るとコンボ（MID は3x、HIGH は5xまで）/, /逆の矢印で踏ん張ると、速度が下がる/, /左右が逆/, /下をくぐる/]) {
      expect(guide.getByText(rule)).toBeInTheDocument();
    }
  });
});
