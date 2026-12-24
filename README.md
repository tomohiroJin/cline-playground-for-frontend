# Game Platform

ブラウザで遊べる複数のゲームをまとめた、React + TypeScript のゲームプラットフォームです。
トップページから各ゲームにアクセスし、共通の設定やハイスコア保存、SNSシェアに対応しています。

## 収録ゲーム

| ゲーム | ジャンル | 詳細 |
|--------|----------|------|
| Picture Puzzle | パズル | [README](src/features/picture-puzzle/README.md) |
| Air Hockey | スポーツ | [README](src/features/air-hockey/README.md) |
| Racing Game | レース | [README](src/features/racing-game/README.md) |
| Falldown Shooter | シューティング | [README](src/features/falldown-shooter/README.md) |
| Labyrinth of Shadows | ホラー迷路 | [README](src/features/labyrinth-of-shadows/README.md) |
| Deep Sea Interceptor | シューティング | [README](src/features/deep-sea-interceptor/README.md) |
| Non-Brake Descent | ランニングアクション | [README](src/features/non-brake-descent/README.md) |
| IPNE | ローグライクRPG | [README](src/features/ipne/README.md) |
| Agile Quiz Sugoroku | クイズ / 教育 | [README](src/features/agile-quiz-sugoroku/README.md) |
| 迷宮の残響 | テキスト探索ローグライト | [README](src/features/labyrinth-echo/README.md) |
| RISK LCD | レーン回避×ローグライトビルド | [README](src/features/risk-lcd/README.md) |
| KEYS & ARMS | レトロLCDアクション（React コンポーネント移植済） | [README](src/features/keys-and-arms/README.md) |
| 原始進化録 - PRIMAL PATH | 三大文明×シナジービルドの自動戦闘ローグライト | [README](src/features/primal-path/README.md) |
| 灰燼の城壁 - ASHEN RAMPART | カードで砦を築くデッキ構築×タワーディフェンス | [README](src/features/ashen-rampart/README.md) |

## 主な機能

- ゲーム一覧ページからの起動
- 設定パネル（音量 / 操作方法 / FPS表示 / アニメーション軽減）
- ハイスコアの永続化（localStorage）
- SNSシェア（Web Share API / X共有）
- アクセシビリティ対応（ランドマーク / ARIA）
- コード分割による初期ロード軽量化

## 技術スタック

- **言語**: TypeScript 6
- **フレームワーク**: React 19
- **ルーティング**: React Router 7
- **スタイリング**: styled-components 6
- **状態管理**: Jotai 3
- **オーディオ**: Tone.js 15
- **ビルドツール**: Webpack 5
- **テスト**: Jest 30

## セットアップ

Node.js 26（LTS）を使います。版は `.nvmrc` に書いてあり、CI も同じ版で動きます（22.22.2 以上でも動作します）。

npm は 12 を使います（`npm install -g npm@12`）。npm 12 は依存パッケージのインストール時スクリプトを既定で止めるため、
実行の可否を `package.json` の `allowScripts` に書いています。今の依存は、どれも止めたままで動きます。

```bash
# 依存パッケージをインストール
npm install

# 開発サーバーを起動（http://localhost:3000）
npm start

# 本番ビルド
npm run build

# 本番ビルドをローカルで確認
npm run preview
```

## テスト

```bash
# テストを実行
npm test

# テストカバレッジ
npm run test:coverage
```

## プロジェクト構成

```text
src/
  ├── assets/                    # ゲームで使う画像・動画（カード画像は features/<id>/assets/）
  ├── components/                # UIコンポーネント
  │   ├── atoms/
  │   ├── molecules/
  │   └── organisms/
  ├── features/                  # ゲームごとのモジュール（manifest.ts・カード画像・実装）
  ├── hooks/                     # カスタムフック
  ├── pages/                     # 各ゲームページ
  ├── store/                     # Jotai アトム
  ├── styles/                    # GlobalStyle など共通スタイル
  ├── types/                     # TypeScript 型定義
  ├── utils/                     # ストレージ・共有・math-utils などのユーティリティ
  ├── games.ts                   # ゲームの登録表
  ├── App.tsx                    # ルート
  └── index.tsx                  # エントリーポイント
```

## 開発者向け情報

### ゲームの追加・取り外し

ゲームは `src/games.ts`（登録表）で管理しています。一覧・ルート・SEO・注意書き・フォントは登録表から作られます。

#### 追加

1. `src/features/<id>/` に Clean Architecture 層と `manifest.ts`・`assets/card.webp` を置く（ページは `src/pages/`）
2. `src/games.ts` に1行足し、`public/sitemap.xml` に URL を足す
3. この README のゲーム一覧の行を足す（詳細は `src/features/<id>/README.md`）
4. テストを先に書いて実装する（TDD）

#### 取り外し

1. `src/games.ts` の1行と `public/sitemap.xml` の URL を消す
2. この README のゲーム一覧の行を消す
3. `src/features/<id>/` を消す
4. `src/pages/` に残っているページと `e2e/<id>/` を消す

`manifest.ts` が静的に import してよいのは型とカード画像だけです。ページは `loadPage` の `import()` で読みます（最初の読み込みにゲーム本体を含めないためです）。

### シミュレーション・レポート基盤（迷宮の残響）

`迷宮の残響` には、本番ロジックをヘッドレスに回してバランス・周回進行・継承・エンディング分布を
計測し、HTMLレポートとして可視化する開発支援ツールを備えています（ゲーム本体のビルドには非同梱）。

```bash
npm run sim:labyrinth-echo   # reports/labyrinth-echo-sim-<日付>.html を生成
```

不変条件チェッカで「変なバグ」を検出し（`error` 違反時は非0終了）、生還率カーブ・真エンディング解禁までの
周回数・レガシー取得タイミング等を一覧できます。詳細は
[`src/features/labyrinth-echo/simulation/README.md`](src/features/labyrinth-echo/simulation/README.md) を参照。

### スタイル注入（styled-components）に関する注意

本番ビルドでは `styled-components` が CSSOM（`insertRule`）でスタイルを注入します。
このとき `createGlobalStyle` 内に `@import` があると注入に失敗し、`npm run preview` など本番相当でスタイルが空になることがあります。
そのため、フォント読み込みは `public/index.html` の `<link rel="stylesheet">` で行い、`createGlobalStyle` には `@import` を書かない方針とします。

## ライセンス

MIT
