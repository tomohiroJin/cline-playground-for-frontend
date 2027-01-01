import { manifest } from './manifest';

describe('manifest（百鬼うつし・暁）', () => {
  it('札と文章の明朝体（Shippori Mincho）を、Google Fonts の family 指定で持つ', () => {
    expect(manifest.font).toBe('Shippori+Mincho:wght@400;700');
  });

  it('音はあるが、点滅は無い', () => {
    expect(manifest.notice).toMatchObject({ hasAudio: true, hasFlashing: false });
  });
});
