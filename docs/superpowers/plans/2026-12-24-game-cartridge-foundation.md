# ゲームのカートリッジ化（土台） Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ゲームの追加・取り外しを「1フォルダ＋登録表の1行＋生成コマンド」で済むようにし、依存違反と未到達ファイルの増加を CI で止める。

**Architecture:** 各 feature が `manifest.ts` を公開し、`src/games.ts` が並べる。共通側（一覧・ルート・SEO・注意書き・フォント）は `GAMES` だけを読む。公開ファイルは `GAMES` から生成し、構造の検査は TypeScript の AST で import を集めて例外表と突き合わせる。

**Tech Stack:** React 19 / TypeScript 6 / Webpack 5 / Jest 30（本体は SWC、`scripts/` は ts-jest）/ ts-node / Playwright

**Spec:** `docs/superpowers/specs/2026-12-24-game-cartridge-foundation-design.md`

## Global Constraints

- URL、localStorage のキーと形式、ゲームの挙動を変えない。注意書きの保存キーは `game-notice-accepted:<path>` のまま
- 一覧ページの最初の読み込みにゲーム本体のコードを混ぜない。manifest の静的 import は型とカード画像だけ
- 新旧の登録方法を両方残したまま PR を終えない
- 新しい依存パッケージを追加しない
- `any` 禁止。コメント・テスト名は日本語。ファイル名は kebab-case、コンポーネントは PascalCase、定数は UPPER_SNAKE_CASE、テストは `*.test.ts(x)`
- 既存の `webpackChunkName` を維持する。無いページには足さない
- 出力の差は設計書6章に挙げたものだけ。ほかの差が出たら直す
- コミットは Conventional Commits（日本語）。`main` へ直接コミットしない。push と PR 作成は本人の指示を受けてから

## Review Focus

1. 受諾済みの人が再訪したとき、注意書きがもう一度出ない（保存キーの維持）→ Task 3
2. 先頭のゲームを外したとき、次のゲームが先行読み込みの枠に入り、画像が欠けない → Task 2
3. ゲーム名に `&`・`"`・`$&` が入っても、`index.html` の属性や置換が壊れない → Task 5
4. 公開ファイルの形が変わって置換先が見つからないとき、黙って古いまま成功せず失敗する → Task 5
5. `export … from` や `import()`、型だけの import でも依存違反を見逃さない → Task 6

## ファイル構成

| ファイル | 役割 |
|---|---|
| `src/shared/game-manifest.ts` | `GameManifest` 型と検索関数 |
| `src/features/<id>/manifest.ts`（14本） | ゲームの登録情報 |
| `src/features/<id>/assets/card.webp`（14本） | カード画像 |
| `src/games.ts` | 登録表 |
| `src/constants/site-seo-data.ts` | サイト共通の SEO 情報（`game-seo-data.ts` から改名し、ゲーム分を除く） |
| `scripts/site/render-site-files.ts` / `generate-site.ts` | 公開ファイルの中身を作る純粋関数 / 読み書きと `--check` |
| `scripts/architecture/import-graph.ts` / `rules.ts` / `exceptions.ts` / `check.ts` | import 収集 / 規則 / 例外表との照合 / コマンド |
| `scripts/architecture/exceptions.json` | 例外表 |

PR の区切り: **PR 1 = Task 1〜4、PR 2 = Task 5、PR 3 = Task 6〜7**

---

### Task 1: manifest 14本と登録表

**Files:**
- Create: `src/shared/game-manifest.ts`, `src/features/<id>/manifest.ts` ×14, `src/games.ts`
- Test: `src/shared/game-manifest.test.ts`, `src/games.test.ts`, `src/games.migration.test.ts`（一時）, `src/games.baseline.json`（一時）

**Interfaces:**
- Produces（`src/shared/game-manifest.ts`）: 設計書 5.1 の `GameManifest`、`findGameByPath(games: readonly GameManifest[], path: string): GameManifest | undefined`、`findGameById(games: readonly GameManifest[], id: string): GameManifest | undefined`
- Produces（`src/games.ts`）: `GAMES: readonly GameManifest[]`
- Produces（各 manifest）: `export const manifest: GameManifest`

登録順・id・path・ページ:

| id（フォルダ名） | path | `src/pages/` | font |
|---|---|---|---|
| picture-puzzle | /puzzle | PuzzlePage | |
| air-hockey | /air-hockey | AirHockeyPage | |
| racing-game | /racing | RacingGamePage | |
| falldown-shooter | /falling-shooter | FallingShooterPage | |
| labyrinth-of-shadows | /maze-horror | MazeHorrorPage | |
| deep-sea-interceptor | /deep-sea-shooter | DeepSeaShooterPage | |
| non-brake-descent | /non-brake-descent | NonBrakeDescentPage | |
| ipne | /ipne | IpnePage | |
| agile-quiz-sugoroku | /agile-quiz-sugoroku | AgileQuizSugorokuPage | |
| labyrinth-echo | /labyrinth-echo | LabyrinthEchoPage | |
| risk-lcd | /risk-lcd | RiskLcdPage | `Silkscreen:wght@400;700` |
| keys-and-arms | /keys-and-arms | KeysAndArmsPage | `Press+Start+2P` |
| primal-path | /primal-path | PrimalPathPage | |
| ashen-rampart | /ashen-rampart | AshenRampartPage | |

- [ ] **Step 1: 移行前の値を、旧コードから機械的に取り出す**

  一時的なテストで旧 `GAME_SEO_DATA`・`GAME_NOTICES`、描画した `GameListPage`（カードの順番・href・aria-label・画像の alt・題名・説明）、`useDocumentTitle` の結果、`sitemap.xml` の lastmod を読み、`src/games.baseline.json` に書く。手で写さない。形は順番どおりの配列で、各要素は
  `{ path, title, documentTitle, ariaLabel, imageAlt, cardDescription, seoDescription, notice: { hasAudio, hasFlashing, recommendedDevice }, lastModified }`。
  画像の alt はカード画像が出ている要素だけ取れるので、残りは旧 `GAME_CARDS` を一時的に export して読む。書き出し用のテストと一時的な export はコミットしない。

- [ ] **Step 2: 失敗するテストを書く**

```ts
// src/games.migration.test.ts（Task 4 で削除する）
import baseline from './games.baseline.json';
import { GAMES } from './games';

it('登録表の値が移行前と一致する', () => {
  expect(
    GAMES.map((g) => ({
      path: g.path,
      title: g.title,
      documentTitle: `${g.title} | Game Platform`,
      ariaLabel: `${g.title} ゲームをプレイする`,
      imageAlt: `${g.title}のゲーム画面プレビュー`,
      cardDescription: g.cardDescription,
      seoDescription: g.seoDescription,
      notice: g.notice,
      lastModified: g.lastModified,
    }))
  ).toEqual(baseline);
});
it('専用フォントは2本だけが持つ', () => {
  expect(GAMES.filter((g) => g.font).map((g) => [g.id, g.font])).toEqual([
    ['risk-lcd', 'Silkscreen:wght@400;700'],
    ['keys-and-arms', 'Press+Start+2P'],
  ]);
});
```

```ts
// src/games.test.ts（恒久）
import { existsSync, readdirSync } from 'fs';
import { join } from 'path';
import { GAMES } from './games';

const featuresDir = join(__dirname, 'features');

it('features の全フォルダに manifest があり、登録表と過不足なく一致する', () => {
  const folders = readdirSync(featuresDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);
  expect(folders.filter((f) => !existsSync(join(featuresDir, f, 'manifest.ts')))).toEqual([]);
  expect(GAMES.map((g) => g.id).sort()).toEqual(folders.sort());
});
it('id と path が重複しない', () => {
  expect(new Set(GAMES.map((g) => g.id)).size).toBe(GAMES.length);
  expect(new Set(GAMES.map((g) => g.path)).size).toBe(GAMES.length);
});
it.each(GAMES.map((g) => [g.id, g] as const))('%s の項目が正しい形をしている', (_id, g) => {
  expect(g.path).toMatch(/^\/[a-z0-9-]+$/);
  expect(g.lastModified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  for (const text of [g.title, g.cardDescription, g.seoDescription, g.cardImage]) {
    expect(text).not.toBe('');
  }
});
```

  `src/shared/game-manifest.test.ts` では、検索関数が一致する要素と、無いときの `undefined` を返すことを確かめる。

- [ ] **Step 3: 失敗を確認** — `npx jest src/games src/shared/game-manifest` → `Cannot find module './games'` で FAIL

- [ ] **Step 4: 型・manifest 14本・登録表を実装**

  文言は baseline の値をそのまま使う。`cardImage` は、このタスクでは既存の `../../assets/images/<旧名>_card_bg.webp` を指す。`loadPage` は `App.tsx` の import 文を移す（`webpackChunkName` も同じ）。

- [ ] **Step 5: 成功を確認** — 同じコマンドで PASS。`npm run typecheck` もエラー 0

- [ ] **Step 6: コミット** — `refactor: 全ゲームに manifest を置き登録表を追加`

---

### Task 2: 一覧ページを登録表から作る

**Files:**
- Modify: `src/pages/GameListPage.tsx`, `src/pages/GameListPage.test.tsx`, `manifest.ts` ×14（画像のパスだけ）
- Move: `src/assets/images/<旧名>_card_bg.webp` → `src/features/<id>/assets/card.webp`（`git mv`、14枚）

**Interfaces:**
- Consumes: `GAMES`、`GameManifest`

- [ ] **Step 1: 失敗するテストを書く** — `GameListPage.test.tsx` の画像モック14行を消し、既存の表示テストは残して、次を足す。登録表を差し替えるテストは `src/pages/GameListPage.registry.test.tsx` に分ける

```tsx
// GameListPage.registry.test.tsx
const makeGame = (n: number): GameManifest => ({
  id: `g${n}`, path: `/g${n}`, title: `ゲーム${n}`,
  cardDescription: `説明${n}`, seoDescription: `SEO${n}`, cardImage: `img${n}.webp`,
  notice: { hasAudio: false, hasFlashing: false, recommendedDevice: 'both' },
  lastModified: '2026-01-01', loadPage: () => Promise.resolve({ default: () => null }),
});
const mockGames: GameManifest[] = [];
jest.mock('../games', () => ({ get GAMES() { return mockGames; } }));

it('登録表の順番どおりにカードが並び、リンク先が path になる', () => { /* 4本で hrefs が ['/g1','/g2','/g3','/g4'] */ });
it('位置だけで先頭3枚を先行読み込みし、1枚目だけ優先度を上げる', () => {
  // 4本: 初期表示の img は img1〜img3 で、いずれも loading="eager"。fetchpriority="high" は img1 だけ
});
it('先頭のゲームを外すと、次の3本が先行読み込みになる', () => { /* 2〜5 の4本: img は img2, img3, img4 */ });
it('登録が2本でも表示できる', () => { /* カード2枚、img 2枚 */ });
```

  コメントに書いた値をそのまま表明する。`matchMedia` と `IntersectionObserver` のモックは既存テストと同じものを使う。

- [ ] **Step 2: 失敗を確認** — `npx jest src/pages/GameListPage` → registry 側が FAIL（旧 `GAME_CARDS` の14枚が出る）

- [ ] **Step 3: 実装**
  - `GameCardData`・`GAME_CARDS`・画像の import を削除し、`GameCard` の props を `{ game: GameManifest; index: number }` にする
  - 先頭3枚は `game.cardImage` を初回描画から `src` に入れる。残りは `useLazyImage` で表示域に近づいてから入れる。渡す関数は `useCallback` で固定する
  - 本数は `<CountUp end={GAMES.length} … />`
  - 画像14枚を `git mv` し、manifest の import を `./assets/card.webp` に変える

- [ ] **Step 4: 成功を確認** — `npx jest src/pages/GameListPage src/games` PASS。`git grep -n "card_bg" -- src` が 0 件

- [ ] **Step 5: コミット** — `refactor: ゲーム一覧を登録表から作りカード画像を各ゲームへ移す`

---

### Task 3: ルート・SEO・注意書き・フォントを登録表から作る

**Files:**
- Rename: `src/constants/game-seo-data.ts` → `src/constants/site-seo-data.ts`（参照元の import も更新）
- Delete: `src/constants/game-notices.ts`
- Modify: `src/App.tsx`, `src/hooks/{useDocumentTitle,useOgpUpdate,useItemListSchema,useGameStructuredData,useMetaDescription,useCanonicalUrl,useFaqSchema,useStructuredData,useGameFont}.ts`, `src/components/organisms/GamePageWrapper.tsx`, `src/components/molecules/GameNotice.tsx`, `src/pages/AboutPage.tsx` と、それぞれのテスト
- Test: `src/games.integration.test.tsx`（新規）, `src/hooks/useGameFont.test.ts`（新規）

**Interfaces:**
- Consumes: `GAMES`、`findGameByPath`、`findGameById`
- Produces: `GameNotice` の props を `{ title: string; notice: GameManifest['notice']; onAccept: () => void }` に変更。`site-seo-data.ts` の公開は `SITE_BASE_URL`・`SITE_NAME`・`FaqItem`・`ABOUT_FAQ_ITEMS`・`META_DESCRIPTIONS`（`GAME_SEO_DATA` と `GameSeoData` は削除）

- [ ] **Step 1: 失敗するテストを書く** — `src/games.integration.test.tsx` で登録表を差し替え、`App` を `MemoryRouter` で描画する。`./pages/GameListPage` はモックしない

```tsx
// mockGames = [既存の代表として path '/g1' のゲーム, 追加した '/new-game']
it('登録表に足したゲームが一覧・本数・ItemList に出る', async () => { /* リンク '/new-game'、ItemList.numberOfItems は 2 */ });
it('足したゲームのページが開き、注意書き・タイトル・説明・OGP・構造化データが揃う', async () => {
  // '/new-game': dialog に '新ゲーム'、document.title === '新ゲーム | Game Platform'
  // meta description === '新ゲームのSEO説明'、og:title === '新ゲーム - Game Platform'
  // JSON-LD に '@type':'VideoGame' かつ name '新ゲーム'
  // OK を押すと '新ゲーム画面' が出て、localStorage['game-notice-accepted:/new-game'] === 'true'
});
it('受諾済みなら注意書きを出さない', async () => { /* 上のキーを先に 'true' にして描画し、dialog が無く '新ゲーム画面' が出る */ });
it('外したゲームは一覧にもルートにも残らない', async () => {
  // mockGames から '/new-game' を除く: リンクが無く、'/new-game' を開いても '新ゲーム画面' が出ず、title は 'Game Platform'
});
it('サイト紹介の本数が登録表と一致する', async () => { /* '/about' で '2種類のゲーム' と '2 種類の' が出て、/1[34] ?種類/ は無い */ });
```

  `App.tsx` と `site-seo-data.ts` は読み込み時に `GAMES` を使うので、差し替えごとに `jest.isolateModules` か、本数別のテストファイルで読み直す。React の二重読み込みで失敗する場合は後者にする。
  `useGameFont.test.ts` では、`risk-lcd` で `https://fonts.googleapis.com/css2?family=Silkscreen:wght@400;700&display=swap` の link が1つ足されてアンマウントで消えること、`air-hockey` では足されないことを確かめる。

- [ ] **Step 2: 失敗を確認** — `npx jest src/games.integration src/hooks/useGameFont` → integration が FAIL、font は旧実装で PASS（挙動の固定）

- [ ] **Step 3: 実装**
  - `App.tsx`: モジュールの先頭で `GAMES.map((g) => ({ path: g.path, Page: lazy(g.loadPage) }))` を1回だけ作り、`GamePageWrapper` で包んで並べる。情報ページの4ルートはそのまま
  - タイトルは `${title} | Game Platform`、og:title は `${title} - ${SITE_NAME}`。情報ページの値は今の場所に残す
  - ItemList の順番と本数は `GAMES`。説明は `` `${GAMES.length}種類の無料ブラウザゲーム` ``
  - 本数の直書き（FAQ、`/` と `/about` の説明、`AboutPage.tsx` の3か所）を `GAMES.length` にする。文言と空白は変えず、`AboutPage.tsx` の 13 は 14 になる
  - `GamePageWrapper`: `findGameByPath(GAMES, pathname)` から `notice` と `title` を取る。保存キーは変えない
  - `useGameFont(gameId: string): void`: `findGameById(GAMES, gameId)?.font` から URL を作る。呼び出し側は変えない

- [ ] **Step 4: 既存テストを合わせる** — `useItemListSchema.test.ts` は期待値を `GAMES` から作り、`GameNotice.test.tsx` は新しい props にする。表明の数は減らさない

- [ ] **Step 5: 成功を確認** — `npx jest src/App src/games src/hooks src/components src/pages src/constants` PASS、`npm run typecheck` エラー 0。
  `git grep -nE "GAME_SEO_DATA|GAME_NOTICES|GAME_CARDS|GAME_FONTS|game-seo-data|game-notices" -- src` が 0 件

- [ ] **Step 6: コミット** — `refactor: ルート・SEO・注意書き・フォントを登録表から作る`

---

### Task 4: 実ブラウザでの確認・文書・PR 1 の仕上げ

**Files:**
- Create: `e2e/all-games-open.spec.ts`
- Modify: `AGENTS.md`
- Delete: `src/games.migration.test.ts`, `src/games.baseline.json`

- [ ] **Step 1: 全ゲームを開く E2E を書く** — Playwright は画像入りの manifest を読めないので、`public/sitemap.xml` の `<loc>` から `/`・`/about`・`/privacy-policy`・`/terms`・`/contact` を除いて一覧を作る

```ts
expect(gamePaths.length).toBeGreaterThan(0);
for (const path of gamePaths) {
  test(`${path} が開く`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${path}?e2e=1`);
    await expect(page).toHaveTitle(/ \| Game Platform$/);
    await expect(page.getByText('Loading game...')).toHaveCount(0);
    await expect(page.locator('#main-content > *').first()).toBeAttached();
    await expect(page.getByText('予期せぬエラーが発生しました')).toHaveCount(0); // ErrorBoundary の見出し
    expect(errors).toEqual([]);
  });
}
```

- [ ] **Step 2: ビルドして確認** — `npm run build` の後 `CI=1 npx playwright test e2e/all-games-open.spec.ts --retries=0` → 14 passed

- [ ] **Step 3: 最初の読み込みが膨らんでいないか確かめる** — `main` とこのブランチのビルドで、`dist/index.html` が読む `*.bundle.js` の合計サイズを比べる。差が 20KB を超えたら、ゲーム本体が混ざっていないか調べて直す。値は PR の本文用に控える

- [ ] **Step 4: `AGENTS.md` を更新** — 「搭載ゲーム（14本）」の列挙を「`src/games.ts` を参照」に置き換え、構成図に `games.ts` と `manifest.ts` を足す。「新規ゲーム追加の手順」を次の内容にする
  - 追加: ① `src/features/<id>/` に層と `manifest.ts`・`assets/card.webp` を置く ② `src/games.ts` に1行足す ③ テストを先に書いて実装する
  - 取り外し: ① `src/games.ts` の1行を消す ② `src/features/<id>/` を消す ③ `src/pages/` に残っているページと `e2e/<id>/` を消す
  - manifest の静的 import は型とカード画像だけ。ページは `loadPage` の `import()` で読む

- [ ] **Step 5: 移行用テストを消す前に最後の確認** — `npx jest src/games` が PASS した出力を記録してから、`games.migration.test.ts` と `games.baseline.json` を削除する（残すと、文言を直すたびに2か所の修正が要る）

- [ ] **Step 6: 全体を確認** — `npm run lint:ci`、`npm run typecheck`、`npm test`、`npm run build`、E2E 全件。すべて緑

- [ ] **Step 7: コミット** — `test: 全ゲームのページが開くことを E2E で確認` と `docs: ゲームの追加・取り外し手順を更新`

---

### Task 5: 公開ファイルの生成（PR 2）

**Files:**
- Create: `scripts/site/render-site-files.ts`, `scripts/site/generate-site.ts`
- Test: `scripts/__tests__/render-site-files.test.ts`
- Modify: `public/{sitemap.xml,llms.txt,index.html,manifest.json}`（生成結果）, `package.json`, `.github/workflows/ci.yml`, `AGENTS.md`

**Interfaces:**
- Consumes: `GAMES`（`generate-site.ts` だけが読む）
- Produces:

```ts
export interface SiteGame { readonly path: string; readonly title: string; readonly seoDescription: string; readonly lastModified: string }
export const renderSitemap: (current: string, games: readonly SiteGame[]) => string;
export const renderLlmsTxt: (current: string, games: readonly SiteGame[]) => string;
export const renderIndexHtml: (current: string, games: readonly SiteGame[]) => string;
export const renderWebManifest: (current: string, games: readonly SiteGame[]) => string;
```

  `package.json`: `"generate:site": "ts-node --project scripts/tsconfig.json scripts/site/generate-site.ts"`、`"check:site": "npm run generate:site -- --check"`

- [ ] **Step 1: 失敗するテストを書く** — 入力には実際の `public/` のファイルと、2本の `SiteGame`（`A & B "C" $&` と `新ゲーム`）を使う

```ts
it('sitemap: ゲームの URL を差し替え、トップと情報ページ4件の項目は変えない', …);
  // <loc> の並び = ['/', '/a', '/new-game', '/about', '/privacy-policy', '/terms', '/contact'] に SITE_BASE_URL を付けたもの
  // ゲームは lastmod = lastModified、changefreq = monthly、priority = 0.8
it('llms.txt: 一覧が「- [title](url): seoDescription」になり、本数が 2種類 になる', …);
it('index.html: 「N種類」がすべて 2種類 になり、keywords は固定の3語とゲーム名になる', …);
  // keywords の先頭は 'ゲーム,ブラウザゲーム,無料'。A & B "C" $& は 'A &amp; B &quot;C&quot; $&amp;' と入る
it('manifest.json: 説明の本数だけが変わり、JSON として読める', …);
it.each([...4関数])('%s: 2回かけても結果が変わらない', …);
it.each([...4関数])('%s: 置換先が無いとエラーになる', …); // current = '' で toThrow(/見つかりません/)
```

- [ ] **Step 2: 失敗を確認** — `npm run test:scripts -- render-site-files` → モジュールが無くて FAIL

- [ ] **Step 3: 純粋関数を実装** — 置換の値は関数で渡し、`$&` を展開させない。HTML の属性では `&`・`"`・`<` をエスケープする

- [ ] **Step 4: 成功を確認** — 同じコマンドで PASS

- [ ] **Step 5: コマンドを実装** — `.webp` を読めるように、`GAMES` を `import()` する前に `Module._extensions['.webp']` を登録し、`module.exports` へファイルパスを入れる（試作で動作確認済み）。`--check` では書き込まず、ずれているファイル名と `npm run generate:site を実行してください` を出して終了コード 1

- [ ] **Step 6: 生成して差分を読む** — `npm run generate:site` の後 `git diff public/`。差は設計書6章のものだけ（sitemap は並び順の変化を含む）。続けて `npm run check:site` が 0 で終わり、`llms.txt` を1文字変えると 1 で終わることを確かめて戻す

- [ ] **Step 7: CI に組み込む** — Lint ジョブの `lint:ci` の後に `npm run check:site`、Test ジョブの `test:coverage` の後に `npm run test:scripts` を足す（今は CI で走っていない）。`npm run ci` は `lint:ci && check:site && typecheck && test && test:scripts && build` にする。`AGENTS.md` のコマンド一覧と追加・取り外しの手順に `npm run generate:site` を足す

- [ ] **Step 8: 確認してコミット** — `npm run ci` と `CI=1 npx playwright test e2e/all-games-open.spec.ts --retries=0` が緑。`feat: 公開ファイルを登録表から生成する`

---

### Task 6: 構造の検査の本体（PR 3）

**Files:**
- Create: `scripts/architecture/{import-graph,rules,exceptions}.ts`
- Test: `scripts/__tests__/architecture.test.ts`（一時フォルダに小さな `src/` を作って検査する）

**Interfaces:**

```ts
// import-graph.ts。パスは src からの相対で、区切りは '/'
export interface ImportEdge { readonly from: string; readonly to: string; readonly isExternal: boolean; readonly isDynamic: boolean; readonly isTypeOnly: boolean }
export interface ImportGraph { readonly files: readonly string[]; readonly edges: readonly ImportEdge[] }
export const isTestFile: (path: string) => boolean;
export const collectImportGraph: (srcDir: string) => ImportGraph;
// rules.ts
export type RuleId = 'cross-feature' | 'shared-to-feature' | 'domain-direction' | 'application-direction' | 'layer-escape' | 'feature-to-root' | 'manifest-imports' | 'unreachable';
export interface Violation { readonly rule: RuleId; readonly from: string; readonly to?: string }
export const findViolations: (graph: ImportGraph) => readonly Violation[];
// exceptions.ts
export interface ExceptionEntry extends Violation { readonly reason?: 'dead' | 'tool' | 'planned'; readonly issue?: number }
export interface CheckResult { readonly added: readonly Violation[]; readonly stale: readonly ExceptionEntry[]; readonly invalid: readonly ExceptionEntry[] }
export const compareWithExceptions: (violations: readonly Violation[], entries: readonly ExceptionEntry[]) => CheckResult;
```

規則の定義（対象は `isTestFile` が false のファイル）:

| 規則 | 違反になる import |
|---|---|
| cross-feature | `features/X/` → `features/Y/` |
| shared-to-feature | `features/` の外 → `features/`。`games.ts` → `features/*/manifest.ts` は可 |
| domain-direction | `domain/` → 同じ場所の `application/`・`infrastructure/`・`presentation/`、または外部の `react`・`react-dom`・`styled-components`・`jotai` |
| application-direction | `application/` → 同じ場所の `infrastructure/`・`presentation/` |
| layer-escape | `domain/`・`application/` → 同じ場所の、4つの層以外のファイル。ルートの層では `shared/`・`types/` を除く |
| feature-to-root | `features/X/` → `features/` の外。`shared/`・`types/` は可。`manifest.ts` の `loadPage` の `import()` も `pages/` を指す間は違反（例外表に載せる） |
| manifest-imports | `features/*/manifest.ts` の静的 import のうち、型だけの import と `./assets/` の画像以外 |
| unreachable | `index.tsx` から、動的 import と型の import も含めてたどれない `.ts`/`.tsx` |

「同じ場所」は、feature 内ならその feature、ルートの層なら `src/` 直下。`isTestFile` は `.test.ts(x)`・`.d.ts`・`setupTests.ts`・`__tests__/`・`__mocks__/`・`__sim__/`・`tests/`・`test-helpers`・`test-factories` に当たるもの。

- [ ] **Step 1: 失敗するテストを書く**
  - 8規則それぞれに「違反が1件だけ出る」「許される形では0件」の組を1つずつ
  - `it.each(['import { a } from', 'import type { A } from', 'export { a } from', 'export * from', "import() 式", "import('…').A 型"])('%s でも features 間の参照を検出する')`
  - `index.ts` の省略、拡張子の省略、画像の import（`to` は実在パス）が解決される
  - 解決できない相対 import があると、ファイル名入りの例外を投げる
  - `compareWithExceptions`: 未登録 → `added`、解消済み → `stale`、理由の無い `unreachable` と `issue` の無い `planned` → `invalid`、完全一致 → 3つとも空

- [ ] **Step 2: 失敗を確認** — `npm run test:scripts -- architecture` が FAIL

- [ ] **Step 3: 実装** — `ts.createSourceFile` で AST をたどる。型検査（`createProgram`）は使わない

- [ ] **Step 4: 成功を確認** — 同じコマンドで PASS

- [ ] **Step 5: コミット** — `feat: 依存方向と未到達ファイルの検査を追加`

---

### Task 7: 例外表を作り CI で動かす

**Files:**
- Create: `scripts/architecture/check.ts`, `scripts/architecture/exceptions.json`
- Modify: `package.json`, `.github/workflows/ci.yml`, `eslint.config.mjs`, `AGENTS.md`

**Interfaces:**
- Consumes: Task 6 の公開関数すべて
- Produces: `npm run check:architecture`。引数なし = 検査、`--json` = 今の違反を出力、`--prune` = 解消済みの行だけ消す。違反を例外表に足す機能は作らず、エラー文で「直すか、理由を添えて手で足す」と案内する

- [ ] **Step 1: コマンドを実装** — 失敗時は規則ごとに `from → to` を並べ、終了コード 1。例外表は `rule`・`from`・`to` の順に並べ、1行1件で書く（差分と衝突を小さくするため）

- [ ] **Step 2: 初回の例外表を作る** — `--json` の結果から作り、`unreachable` の理由を次で付ける
  - `planned`（issue 264）: `features/racing-game/` の `components/campaign/{BranchSelectScreen,CrtOverlay,EndingScreenFull}.tsx` と `domain/race/difficulty.ts`
  - `tool`: `features/labyrinth-echo/simulation/` 配下すべて、`features/ashen-rampart/` の `application/simulation/` 配下すべて・`domain/combat/run-simulation.ts`・`domain/expedition/{axis-knockout,axis-strategy,stage-difficulty}.ts`・`domain/shared/{holm,mcnemar}.ts`・`presentation/applied-css.ts`
  - 残りは `dead`

- [ ] **Step 3: 数を既知の実測と照合** — 設計時の計測は未到達 161 個・features 間 0 件。違う場合は原因（PR 1 での削除、テスト判定の差など）を特定して記録する。`cross-feature` と `manifest-imports` が 0 件でなければ、例外にせず直す

- [ ] **Step 4: 検査が効くことを実物で確かめる** — ① 適当な feature に他 feature の import を1行足す → 終了コード 1 ② 例外表に架空の行を足す → 終了コード 1 ③ 両方戻す → 0。変更はコミットしない

- [ ] **Step 5: CI と lint に組み込む** — Lint ジョブと `npm run ci` の `check:site` の後に `check:architecture`。ESLint の rules に `"react/no-danger": "error"` を足し、`npm run lint:ci` がエラー 0

- [ ] **Step 6: `AGENTS.md` を更新** — 依存関係のルールに「`npm run check:architecture` で強制」と、例外表の読み方（3つの理由、`--prune`、増やさないこと）を足す。コマンド一覧にも足す

- [ ] **Step 7: 確認してコミット** — `npm run ci` が緑。`feat: 構造の検査を CI で実行する`

---

## 最後の確認

- [ ] 設計書8章の完了条件を1つずつ、コマンドの出力で確かめる
- [ ] 「共通側の本体コードでゲームを名指しする箇所が無い」: `src/` のうち `features/`・`pages/`・`games.ts`・テストを除いて14本の id と path を `git grep` する。残ってよいのは Picture Puzzle のルート直下の本体だけ
- [ ] 本人の指示を受けてから、PR 3本を順に作る。PR 2・3 は前の PR のマージ後に `main` から切り直すか、前のブランチに積む
- [ ] マージ後、Issue #242 に、進め方がゲーム単位に変わったことと残りの順番（設計書9章）を本人の確認を取ってコメントする
