/**
 * styles のテスト
 */
import React from 'react';
import { render } from '@testing-library/react';
import {
  GameContainer,
  Title,
  SubTitle,
  GameButton,
  StatText,
  LogContainer,
  SpeedBtn,
  SurrenderBtn,
  AllyBadge,
  TierHeader,
  TreeNodeBox,
  SkillBtn,
  TabBtn,
  GameShell,
  Screen,
  BattleFixedBottom,
} from './styles';

/** レンダリング後の全 CSS 文字列を取得するヘルパー */
function renderAndGetCss(ui: React.ReactElement): string {
  const { unmount } = render(ui);
  const styles = Array.from(document.head.querySelectorAll('style'));
  const css = styles.map(s => s.textContent).join('');
  unmount();
  return css;
}

describe('フォントサイズ CSS 変数化', () => {
  it('Title が var(--fs-title) を使用する', () => {
    const css = renderAndGetCss(<GameContainer><Title>テスト</Title></GameContainer>);
    expect(css).toContain('var(--fs-title');
  });

  it('SubTitle が var(--fs-subtitle) を使用する', () => {
    const css = renderAndGetCss(<GameContainer><SubTitle>テスト</SubTitle></GameContainer>);
    expect(css).toContain('var(--fs-subtitle');
  });

  it('GameButton が var(--fs-button) を使用する', () => {
    const css = renderAndGetCss(<GameContainer><GameButton>テスト</GameButton></GameContainer>);
    expect(css).toContain('var(--fs-button');
  });

  it('StatText が var(--fs-panel) を使用する', () => {
    const css = renderAndGetCss(<GameContainer><StatText>テスト</StatText></GameContainer>);
    expect(css).toContain('var(--fs-panel');
  });

  it('LogContainer が var(--fs-tiny) を使用する', () => {
    const css = renderAndGetCss(<GameContainer><LogContainer>テスト</LogContainer></GameContainer>);
    expect(css).toContain('var(--fs-tiny');
  });

  it('SpeedBtn が var(--fs-tiny) を使用する', () => {
    const css = renderAndGetCss(<GameContainer><SpeedBtn>テスト</SpeedBtn></GameContainer>);
    expect(css).toContain('var(--fs-tiny');
  });

  it('SurrenderBtn が var(--fs-tiny) を使用する', () => {
    const css = renderAndGetCss(<GameContainer><SurrenderBtn>テスト</SurrenderBtn></GameContainer>);
    expect(css).toContain('var(--fs-tiny');
  });

  it('AllyBadge が var(--fs-tiny) を使用する', () => {
    const css = renderAndGetCss(<GameContainer><AllyBadge>テスト</AllyBadge></GameContainer>);
    expect(css).toContain('var(--fs-tiny');
  });

  it('TierHeader が var(--fs-panel) を使用する', () => {
    const css = renderAndGetCss(<GameContainer><TierHeader>テスト</TierHeader></GameContainer>);
    expect(css).toContain('var(--fs-panel');
  });

  it('TreeNodeBox が var(--fs-panel) を使用する', () => {
    const css = renderAndGetCss(<GameContainer><TreeNodeBox>テスト</TreeNodeBox></GameContainer>);
    expect(css).toContain('var(--fs-panel');
  });

  it('SkillBtn が var(--fs-panel) を使用する', () => {
    const css = renderAndGetCss(<GameContainer><SkillBtn>テスト</SkillBtn></GameContainer>);
    expect(css).toContain('var(--fs-panel');
  });

  it('TabBtn が var(--fs-panel) を使用する', () => {
    const css = renderAndGetCss(<GameContainer><TabBtn>テスト</TabBtn></GameContainer>);
    expect(css).toContain('var(--fs-panel');
  });
});

describe('GameShell レイアウト', () => {
  it('GameShell がレンダリングできる', () => {
    const { container } = render(
      <GameContainer>
        <GameShell data-testid="shell">テスト</GameShell>
      </GameContainer>
    );
    const shell = container.querySelector('[data-testid="shell"]');
    expect(shell).toBeTruthy();
  });

  it('GameShell に style タグ内で width: 720px が含まれる', () => {
    render(
      <GameContainer>
        <GameShell>テスト</GameShell>
      </GameContainer>
    );
    const styleTag = document.head.querySelector('style');
    expect(styleTag).toBeTruthy();
    const css = styleTag!.textContent || '';
    expect(css).toContain('width:720px');
    expect(css).toContain('height:960px');
  });

  it('Screen コンポーネントが var(--sp-screen-pad) パディングを使用する', () => {
    render(
      <GameContainer>
        <Screen>テスト</Screen>
      </GameContainer>
    );
    const styleTag = document.head.querySelector('style');
    const css = styleTag!.textContent || '';
    expect(css).toContain('--sp-screen-pad');
  });

  it('GameShell に dvh フォールバック付きモバイルスタイルが含まれる', () => {
    render(
      <GameContainer>
        <GameShell>テスト</GameShell>
      </GameContainer>
    );
    const styles = Array.from(document.head.querySelectorAll('style'));
    const css = styles.map(s => s.textContent).join('');
    expect(css).toContain('100dvh');
  });
});

describe('Phase 4: 個別画面レイアウト調整', () => {
  it('LogContainer が --game-height に連動した max-height を持つ', () => {
    const css = renderAndGetCss(
      <GameContainer><LogContainer>テスト</LogContainer></GameContainer>
    );
    expect(css).toContain('--game-height');
  });

  it('SkillBtn が min-width: 120px, min-height: 52px を持つ', () => {
    const css = renderAndGetCss(
      <GameContainer><SkillBtn>テスト</SkillBtn></GameContainer>
    );
    expect(css).toContain('min-width:120px');
    expect(css).toContain('min-height:52px');
  });

  it('BattleFixedBottom が拡大されたパディングを持つ', () => {
    const css = renderAndGetCss(
      <GameContainer><BattleFixedBottom>テスト</BattleFixedBottom></GameContainer>
    );
    expect(css).toContain('10px 0 8px');
  });

  it('prefers-reduced-motion メディアクエリが含まれる', () => {
    const css = renderAndGetCss(
      <GameContainer>テスト</GameContainer>
    );
    expect(css).toContain('prefers-reduced-motion');
  });
});
