# ゲームのカートリッジ化 — 土台の設計

- 日付: 2026-12-24
- 対象: Issue #242（全体リファクタリング）の最初の作業
- 決め方: 案A（カートリッジ化）は本人が選択。「**私の判断**」と書いた箇所は本人の承認前の提案

## 1. 意図（本人の言葉）

- 「どのゲームを変更しても他のゲームに影響が極小または一切影響がない状態になっている。」
- 「変更容易性が高く、新しい機能を追加しようとしても簡単に追加変更することができる。」
- 「抽象と共通化を利用してアーキテクトがわかりやすい形になっており認知しやすい状態になっている。」
- 「アイデアを追加しやすく新しいゲームを追加するのも容易にでき取り外すのも容易に可能となっている。」
- 「ゲームごとに優位性をつけずに平等に取り扱えることができる状況になっている」

## 2. いまの状態（2026-12-24 に実測）

- features 同士の参照は 0 件。独立性の土台はある。
- ゲーム1本の登録が最低8か所に分かれている: `App.tsx`・`GameListPage.tsx`・`constants/game-seo-data.ts`・`constants/game-notices.ts`・`hooks/useDocumentTitle.ts`・`pages/<Name>Page.tsx`・`public/sitemap.xml`・`public/llms.txt`（専用フォントがあれば `hooks/useGameFont.ts` も）。ほかに `index.html` の keywords と、本数の直書きが FAQ・サイト紹介・構造化データ・`manifest.json` などに散らばっている。
- 書き漏れが実際に起きている: `llms.txt` に灰燼の城壁が無い。`llms.txt`・`index.html`・`public/manifest.json`・`AboutPage.tsx` の一部は「13種類」のまま。
- 扱いが不揃い: 一覧の先頭3本だけ画像の読み込み方が別コード。Picture Puzzle の本体だけ `src/` 直下。
- `src/index.tsx` から届かないファイルが 161 個・約 9,600 行。うち約 20 個は測定用の道具、4 個は #264 でつなぐ予定の部品。
- 3月20〜22日に4ゲーム（air-hockey・racing-game・deep-sea-interceptor・non-brake-descent）へ層が作られたが、切り替えが終わらず旧側が動いている。

## 3. 目標・非目標・反目標

目標
- G1 ゲームの追加は「フォルダを置く＋登録表に1行＋生成コマンド」、取り外しはその逆で済む
- G2 全14本が同じ形の manifest を持ち、共通側にゲーム別の分岐や名指しが無い
- G3 依存方向の違反と未到達ファイルが、これ以上増えたら CI が落ちる

非目標（後の作業）
- ゲームの中身の整理（層の統一・死んだ実装の削除・巨大ファイルの分割・改名）
- `pages/*Page.tsx` の移動。各ゲームの番で feature 内へ移す
- 音・ゲームループ・入力の共通化。各ゲームを整理した後、同じ形だと確かめたものだけを対象にする

反目標（起きたら失敗）
- URL、localStorage のキーと形式、ゲームの挙動が変わる
- 一覧ページの最初の読み込みにゲーム本体のコードが混ざる
- 新旧の登録方法が両方残ったまま PR を終える

## 4. やり方の候補

| 案 | 得るもの | 失うもの | 採否 |
|---|---|---|---|
| A. カートリッジ化し、1ゲームずつ仕上げる | 途中で止めても終わったゲームは完成形。他のゲームに触らない | 全部終わるまで新旧の形が混在 | **採用（本人）** |
| B. Issue の順に全ゲームを横断 | 同種の作業をまとめられる | 1つの PR が多くのゲームに触る。止まると全部が中途半端 | 不採用 |
| C. ゲームごとに別パッケージ | 独立性が最も強い | ビルド・テスト・CI の作り直し。A の後でも移れる | 不採用 |

登録表は明示的な一覧にする（**私の判断**）。フォルダの自動検出は1行を省けるが、Webpack 専用の機能に頼るため Jest で動かず、表示順も決められない。

## 5. 設計

### 5.1 manifest

各 `src/features/<id>/manifest.ts` が、次の型の値を `manifest` という名前で公開する。型は `src/shared/game-manifest.ts` に置く。

```ts
export interface GameManifest {
  readonly id: string;               // features のフォルダ名と同じ
  readonly path: string;             // 今の URL をそのまま使う（例: /falling-shooter）
  readonly title: string;            // 一覧・タブ・SEO・注意書きで共通
  readonly cardDescription: string;  // 一覧カードの説明（今の文言）
  readonly seoDescription: string;   // 検索・共有用の説明（今の文言）
  readonly cardImage: string;        // 画像の URL（静的 import）
  readonly notice: {
    readonly hasAudio: boolean;
    readonly hasFlashing: boolean;
    readonly recommendedDevice: 'pc' | 'both';
  };
  readonly font?: string;            // Google Fonts の family 指定。使うゲームだけ
  readonly lastModified: string;     // sitemap 用。今の値を移す
  readonly loadPage: () => Promise<{ default: React.ComponentType }>;
}
```

- ゲーム名は現在、一覧・SEO・注意書き・タブの4か所で全14本とも一致しているので `title` に統一する。
- 2種類の説明文は内容が違うため、両方をそのまま移す。文言の見直しはしない。
- aria-label は `title` から作る。今の文言と同じになる。
- カード画像14枚は `src/assets/images/` から各 feature の `assets/` へ移す。Webpack の設定は `asset/resource` なので、静的 import で最初の読み込みに入るのは URL の文字列だけになる。
- `loadPage` は当面 `src/pages/` の既存ページを指す。既存の `webpackChunkName` は維持する。
- manifest が静的に import してよいのは型とカード画像だけ。これで一覧にゲーム本体が混ざらない。

### 5.2 登録表

`src/games.ts` が14本の manifest を import し、`GAMES: readonly GameManifest[]` として公開する。並び順は今の一覧の表示順。

| 使う側 | 変更後 |
|---|---|
| `App.tsx` | `GAMES` からルートを作る。`lazy()` はモジュール読み込み時に1回だけ呼ぶ |
| `GameListPage.tsx` | `GAMES` からカードを作る。先行読み込みは「先頭3枚」という位置だけで決め、全カードを同じコードで描く。本数の表示も `GAMES.length` |
| タイトル・説明・OGP・構造化データの各フック | `GAMES` から引く。情報ページ（`/about` など）の値は今の場所に残す |
| `GamePageWrapper.tsx` | 注意書きを `GAMES` から引く。保存キー `game-notice-accepted:<path>` は変えない |
| 本数の直書き（`game-seo-data.ts` の FAQ と説明文、`useItemListSchema.ts`、`AboutPage.tsx`） | `GAMES.length` から作る（**私の判断**。残すとゲーム追加のたびに手直しが要り、G1 を満たせない） |
| `useGameFont.ts` | 引数の id で `GAMES` から `font` を引く。呼び出し側は変えない |

`GAME_SEO_DATA`・`GAME_NOTICES`・`TITLE_MAP` のゲーム分・`GAME_CARDS`・`GAME_FONTS` は、同じ PR で削除する。

### 5.3 公開ファイルの生成

`npm run generate:site` が `GAMES` から次を書き換える。生成結果は git に含め、`GAMES` とずれていたら CI で落とす。

- `sitemap.xml`: ゲームの URL。情報ページの項目は保つ
- `llms.txt`: ゲーム一覧と本数。説明には `seoDescription` を使う
- `index.html`: 「N種類」の本数と keywords のゲーム名（`title` をそのまま使う。**私の判断**）
- `public/manifest.json`: 説明文の本数

### 5.4 構造の検査

`npm run check:architecture` を追加し、CI の Lint ジョブと `npm run ci` で実行する。TypeScript の構文解析で import を集めるので、新しい依存パッケージは要らない。ESLint には `react/no-danger`（error）だけを足す。

| 規則 | 現状 |
|---|---|
| feature は他の feature を参照しない | 0件 |
| 共通側は feature を参照しない（`games.ts` → manifest は可） | 例外表に載せる |
| `domain` は `application`・`infrastructure`・`presentation`・React を参照しない | 例外表に載せる |
| `application` は `infrastructure`・`presentation` を参照しない | 着手時に実測 |
| `domain`・`application` は層の外を参照しない（`shared/`・`types/` は可） | 例外表に載せる |
| feature がルートで参照してよいのは `shared/`・`types/` だけ | 例外表に載せる |
| manifest の静的 import は型とカード画像だけ | 0件で始める |
| 本体のファイルは `src/index.tsx` から届く | 例外表に載せる |

- **例外表**は git に含める。載っていない違反が出たら失敗し、解消済みの行が残っていても失敗する。このため例外は減る方向にしか動かない。
- 未到達ファイルには理由を付ける: `dead`（消す候補）、`tool`（測定用の道具。残す）、`planned`（つなぐ Issue がある。例: #264）。
- 検査の対象は本体コード。テストファイルは対象外（**私の判断**）。
- labyrinth-of-shadows の `domain` → `application` は、Issue では最初に直すとしているが、ゲームの中身なので例外表に載せ、そのゲームの番で直す（**私の判断**）。

### 5.5 文書

`AGENTS.md` の「新規ゲーム追加の手順」を新しい手順に直し、取り外しの手順、manifest の説明、依存の規則、検査の使い方を足す。`CLAUDE.md` はこのファイルへのリンクなので触らない。

## 6. 見た目や出力が変わる点

- 構造化データのゲームの順番が一覧の表示順になる（深海とノンブレーキが入れ替わる）
- `llms.txt` に灰燼の城壁が加わり、説明文が `seoDescription` に揃う
- `index.html`・`llms.txt`・`public/manifest.json`・サイト紹介ページに残る「13種類」が「14種類」になる
- keywords に「灰燼の城壁 - ASHEN RAMPART」が加わり、「PRIMAL PATH」が「原始進化録 - PRIMAL PATH」になる

## 7. PR の分け方

1. **登録表**: 移行前の値を固定するテスト → manifest 14本・`games.ts`・使う側の切り替え・旧定義の削除・`AGENTS.md`
2. **公開ファイルの生成**
3. **構造の検査**

1 → 2 の順は必須。3 は 1 の後ならいつでもよい。

## 8. 完了条件

- 移行前に記録した全14本の URL・タイトル・説明・注意書き・フォントが、移行後も一致する（6章の差を除く）
- 登録表にテスト用のゲームを足す・1本外すだけで、一覧・ルート・タイトル・SEO・注意書きが追従することをテストで示す
- 共通側の本体コードで、登録表以外にゲームを名指しする箇所が無い（`pages/` と Picture Puzzle のルート直下の本体は、各ゲームの番まで例外）
- 違反を1つ足すと検査が落ち、例外を1つ解消して表を直さなくても落ちることをテストで示す
- 14本すべてのページが実ブラウザで開く
- 各 PR で `npm run ci` と E2E が緑

## 9. この後の進め方

1. 共通コード（`utils/math-utils.ts`・`utils/score-storage.ts`・共有ボタンなど）を `shared/` へ移す小さな PR
2. Picture Puzzle を `features/picture-puzzle/` へ移す
3. 二重実装のある4本: air-hockey → racing-game → deep-sea-interceptor → non-brake-descent
4. 残り9本。順番は着手時に決める。ashen-rampart の徴発 UI を残すかは本人の判断が要る

**1ゲームの完了条件（全ゲーム共通）**
- そのゲームの例外表が `tool` と `planned` 以外は空
- 動いている実装が1系統だけ
- ページ・スタイル・画像・テスト用の設定が feature 内にある（racing-game と primal-path は、全テスト共通の設定からの参照も外す）
- ファイル名が規則どおり: ファイルは kebab-case、コンポーネントは PascalCase、テストは `*.test.ts(x)`
- 遊びの挙動と保存データが変わっていない

各ゲームは別々に設計し、着手前に確認を取る。

## 10. 作る人に任せること

- 生成と検査のスクリプトの内部構成、例外表の書式、`manifest.ts` から画像を読むための Node 側の工夫
- 移行前の値を固定するテストの書き方
- `App.tsx` のスタイル定義を別ファイルへ出すかどうか
