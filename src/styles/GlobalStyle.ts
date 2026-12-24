import { createGlobalStyle } from 'styled-components';
import { lightTokens, darkTokens } from '../shared/styles/tokens';

export const GlobalStyle = createGlobalStyle`
  :root {
    /* 既存変数（後方互換） */
    --bg-gradient: linear-gradient(135deg, #0cebeb, #20e3b2, #29ffc6);
    --text-primary: #333;
    --text-secondary: #666;
    --accent-color: #4caf50;
    --success-color: #4caf50;
    --glass-bg: rgba(255, 255, 255, 0.8);
    --glass-border: rgba(255, 255, 255, 0.5);
    --glass-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.15);

    /* デザイントークン */
    ${lightTokens}
  }

  /* Dark Theme / Premium Theme Override */
  body.premium-theme {
    /* 既存変数（後方互換） */
    --bg-gradient: linear-gradient(135deg, #0f0c29, #302b63, #24243e);
    --text-primary: #ffffff;
    --text-secondary: rgba(255, 255, 255, 0.75);
    --accent-color: #00d2ff;
    --success-color: #4caf50;
    --glass-bg: rgba(255, 255, 255, 0.05);
    --glass-border: rgba(255, 255, 255, 0.1);
    --glass-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.3);

    /* デザイントークン（ダークモードオーバーライド） */
    ${darkTokens}

    /* パララックス背景が全面を覆うためグラデーションアニメーション不要 */
    animation: none;
    background-size: 100% 100%;
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  body {
    font-family: 'Inter', system-ui, -apple-system, sans-serif;
    background: var(--bg-gradient);
    background-size: 400% 400%;
    animation: gradientBG 15s ease infinite;
    color: var(--text-primary);
    min-height: 100vh;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;

  }

  @keyframes gradientBG {
    0% { background-position: 0% 50%; }
    50% { background-position: 100% 50%; }
    100% { background-position: 0% 50%; }
  }

  h1, h2, h3, h4, h5, h6 {
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  a {
    color: inherit;
    text-decoration: none;
  }

  button {
    font-family: inherit;
  }

  /* ページ遷移トランジション: フェードイン */
  @keyframes pageFadeIn {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  /* Suspense fallback 用フェードイン */
  .page-loading {
    animation: pageFadeIn 0.3s ease-out;
  }

  /* メインコンテンツ用フェードイン */
  main[role="main"] > * {
    animation: pageFadeIn 0.3s ease-out;
  }

  @media (prefers-reduced-motion: reduce) {
    .page-loading,
    main[role="main"] > * {
      animation: none;
    }
  }
`;
