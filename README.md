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

1. `src/features/<id>/` に Clean Architecture 層と `manifest.ts`・`assets/card.webp` を置く。ページも `src/features/<id>/presentation/` に置き、`manifest.ts` の `loadPage` から `() => import('./presentation/<ページ名>')` で読む（`src/pages/` には置かない）
2. `src/games.ts` に1行足す
3. `npm run generate:site` を実行する（`public/` の `sitemap.xml`・`llms.txt`・`index.html`・`manifest.json` を登録表から更新する。ずれは `npm run check:site` で検出でき、CI でも確認する）。この README のゲーム一覧の行は手で足す（詳細は `src/features/<id>/README.md`）
4. テストを先に書いて実装する（TDD）
5. `npm run check:architecture` を通す。上の置き方なら、[例外表](#構造の検査)に行を足さずに通る

今は、feature からルートの `src/hooks/`・`src/utils/`・`src/components/` などを使うと `feature-to-root` の違反になります。ルートで使ってよいのは `src/shared/` と `src/types/` だけです。ルートにあるコードをゲームで使いたくなったら、`src/shared/` へ移してから使います。ただし `font` を使う場合は、ページから `src/hooks/useGameFont.ts` を呼ぶので、今は[構造の検査](#構造の検査)の手順で例外表に1行足します。

`src/shared/` には、2本以上のゲーム、またはゲームとサイト共通の画面が使うコードだけを置きます。1本しか使わないコードは、そのゲームの中に置きます。

| 置き場所 | 中身 |
|----------|------|
| `shared/utils/`・`shared/constants/` | 計算・整形などの関数と定数。`domain` から使ってよいのはこの2つだけ |
| `shared/storage/` | 保存（スコアの履歴） |
| `shared/components/`・`shared/styles/` | 画面の部品とデザイントークン |

#### 取り外し

1. `src/games.ts` の import と配列の行を消す
2. `npm run generate:site` を実行し、この README のゲーム一覧の行を消す
3. `src/features/<id>/` を消す
4. `src/pages/` に残っているページ（とそのテスト・スタイル）と `e2e/<id>/` を消す
5. `npm run check:architecture -- --prune` で、消したゲームの行を例外表から消す。このゲームだけが使っていた共通のファイルは「例外表に無い違反」の `unreachable` に出るので、消す
6. `git grep -nE '<id>|<パス>|<題名>' -- src public e2e scripts '*.js' '*.json' ':!docs'` で残りを探して消し（下の表も確認。コメント内の例は残してよい）、`npm run check:site`・`npm run check:architecture`・`npm run lint:ci`・`npm run typecheck`・`npm run test:coverage`・`npm run test:scripts` を通す

次のゲームは、ほかの場所にもゲーム固有の記述があります（各ゲームを整理するまでの一時的な一覧です）。

| id | 残る記述 |
|----|----------|
| `picture-puzzle` | 実装の多くが `src/` 直下の共通ディレクトリ（`domain/`・`application/`・`components/` など）、`public/images/default/`、`public/videos/default/` にある。多くのテストが `/puzzle` を例に使う |
| `air-hockey` | `e2e/air-hockey-*.spec.ts`（スナップショット含む）・`e2e/s6-8-smoke.spec.ts`、`public/assets/`、`scripts/air-hockey/`・`scripts/__tests__/audit-portrait-fringe.test.ts`、`package.json` の `audit:portrait`・`test:e2e:perf`、`src/hooks/` の `useFullScreenRoute`・`useGameFont` のテスト |
| `racing-game` | `src/setupTests.ts` の import と呼び出し |
| `labyrinth-of-shadows` | `useFullScreenRoute` のテスト |
| `ipne` | `src/assets/images/ipne_*`・`src/assets/videos/ipne_*`、`useDocumentTitle`・`useFullScreenRoute` のテスト |
| `agile-quiz-sugoroku` | `src/assets/images/aqs_*`、`e2e/helpers/aqs-helper.ts` |
| `labyrinth-echo` | `src/assets/images/le_*`、`package.json` の `sim:labyrinth-echo`、`GameListPage`・`useDocumentTitle`・`useMetaDescription` のテスト |
| `risk-lcd` | `jest.config.js` の `coverageThreshold`、`useGameFont`・`useFullScreenRoute` のテスト |
| `keys-and-arms` | `src/App.keys-and-arms-route.test.tsx`、`useGameFont`・`GameListPage` のテスト |
| `primal-path` | `jest.config.js` の `setupFilesAfterEnv` と `coverageThreshold`、`e2e/helpers/primal-path-helper.ts`、`useMetaDescription`・`useFullScreenRoute`・`GameListPage` のテスト |

`manifest.ts` が静的に import してよいのは型とカード画像だけです。ページは `loadPage` の `import()` で読みます（最初の読み込みにゲーム本体を含めないためです）。

`manifest.ts` の `font`（Google Fonts の指定）は、書いただけでは読み込まれません。ページ側で `useGameFont('<id>')`（`src/hooks/useGameFont.ts`）を呼んで初めて読み込まれます。

### 構造の検査

`npm run check:architecture` で `src/` の本体コード（テストを除く）を検査します。CI の Lint ジョブと `npm run ci` でも実行します。

- feature は他の feature を参照しない
- 共通側は feature を参照しない（`games.ts` → `manifest.ts` は可）
- `shared/` は `shared/`・`types/` の外を参照しない
- `domain` が `shared/` で参照してよいのは `utils/`・`constants/` だけ（画面部品や保存を使わない）
- `domain` は `application`・`infrastructure`・`presentation`・React などの UI ライブラリを、`application` は `infrastructure`・`presentation` を参照しない
- `domain`・`application` は層の外を参照しない。feature がルートで参照してよいのは `shared/`・`types/` だけ
- `manifest.ts` が静的に import してよいのは型とカード画像だけ
- 本体のファイルは `src/index.tsx` から import をたどって届く

今ある違反は例外表 `scripts/architecture/exceptions.json`（1行1件）に載せています。表に無い違反があっても、解消済みの行が残っていても失敗するので、例外は減らしていくのが原則です。

未到達ファイル（`unreachable`）の行には理由（`reason`）を書きます。

| reason | 意味 |
|--------|------|
| `dead` | 消す候補 |
| `tool` | 測定用の道具。残す |
| `planned` | これからつなぐ。Issue 番号を `issue` に書く |

- 違反を解消したら `npm run check:architecture -- --prune` で行を消す（`--prune` が行を足すことはありません）
- 行を足すのは、直せない理由があるときだけです。手で足し、`unreachable` は `reason` を、ほかの規則は PR の説明に理由を書く
- 今の違反の一覧は `npm run check:architecture -- --json` で、例外表の行の形で出せます（`--prune` と同時には指定できません）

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
