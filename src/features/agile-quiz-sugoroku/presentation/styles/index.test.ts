describe('styles re-export', () => {
  it('animations モジュールからキーフレームがエクスポートされる', async () => {
    const animations = await import('./animations');
    expect(animations.pulse).toBeDefined();
    expect(animations.shake).toBeDefined();
    expect(animations.fadeSlideIn).toBeDefined();
    expect(animations.floatY).toBeDefined();
    expect(animations.popIn).toBeDefined();
    expect(animations.titleGlow).toBeDefined();
    expect(animations.gradeReveal).toBeDefined();
    expect(animations.barGrow).toBeDefined();
    expect(animations.radarFill).toBeDefined();
  });

  it('common モジュールから共通コンポーネントがエクスポートされる', async () => {
    const common = await import('./common');
    expect(common.PageWrapper).toBeDefined();
    expect(common.Panel).toBeDefined();
    expect(common.Button).toBeDefined();
    expect(common.SectionBox).toBeDefined();
    expect(common.StatsGrid).toBeDefined();
    expect(common.Scanlines).toBeDefined();
    expect(common.Divider).toBeDefined();
  });

  it('layout モジュールからレイアウトコンポーネントがエクスポートされる', async () => {
    const layout = await import('./layout');
    expect(layout.TimerContainer).toBeDefined();
    expect(layout.TitleGlow).toBeDefined();
    expect(layout.SprintNumber).toBeDefined();
    expect(layout.EventCard).toBeDefined();
    expect(layout.HeaderInfo).toBeDefined();
    expect(layout.FeatureItem).toBeDefined();
  });

  it('quiz モジュールからクイズスタイルがエクスポートされる', async () => {
    const quiz = await import('./quiz');
    expect(quiz.OptionButton).toBeDefined();
    expect(quiz.OptionLabel).toBeDefined();
    expect(quiz.QuizQuestion).toBeDefined();
    expect(quiz.ResultBanner).toBeDefined();
    expect(quiz.OptionsContainer).toBeDefined();
  });

  it('result モジュールからリザルトスタイルがエクスポートされる', async () => {
    const result = await import('./result');
    expect(result.GradeCircle).toBeDefined();
    expect(result.TypeCard).toBeDefined();
    expect(result.BarChartContainer).toBeDefined();
    expect(result.CategoryBadge).toBeDefined();
    expect(result.RadarPolygon).toBeDefined();
    expect(result.StrengthText).toBeDefined();
    expect(result.BuildSuccess).toBeDefined();
  });

  it('index からすべてのエクスポートが利用可能', async () => {
    const styles = await import('.');
    // アニメーション
    expect(styles.pulse).toBeDefined();
    // 共通
    expect(styles.PageWrapper).toBeDefined();
    // レイアウト
    expect(styles.TimerContainer).toBeDefined();
    // クイズ
    expect(styles.OptionButton).toBeDefined();
    // リザルト
    expect(styles.GradeCircle).toBeDefined();
  });
});

describe('新規アニメーション定義', () => {
  it('フラッシュアニメーションがエクスポートされる', async () => {
    const animations = await import('./animations');
    expect(animations.greenFlash).toBeDefined();
    expect(animations.redFlash).toBeDefined();
    expect(animations.grayOut).toBeDefined();
  });

  it('フロートアップアニメーションがエクスポートされる', async () => {
    const animations = await import('./animations');
    expect(animations.floatUp).toBeDefined();
  });

  it('コンボ段階別アニメーションがエクスポートされる', async () => {
    const animations = await import('./animations');
    expect(animations.comboFire).toBeDefined();
    expect(animations.comboLightning).toBeDefined();
    expect(animations.comboRainbow).toBeDefined();
    expect(animations.comboLegendary).toBeDefined();
  });

  it('ボード関連アニメーションがエクスポートされる', async () => {
    const animations = await import('./animations');
    expect(animations.slideMove).toBeDefined();
    expect(animations.emergencyBlink).toBeDefined();
  });

  it('吹き出しアニメーションがエクスポートされる', async () => {
    const animations = await import('./animations');
    expect(animations.bubbleFadeIn).toBeDefined();
  });
});
