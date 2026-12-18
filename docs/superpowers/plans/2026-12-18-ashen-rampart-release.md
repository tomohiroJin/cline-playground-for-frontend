# 灰燼の城壁 一定の完成（リリース版）実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 開始→遊ぶ→ゴール→終了が遊ぶ人の操作だけでつながり、開発用の要素が画面に出ず、城と仲間の体力がひと目でわかる状態にする。

**Architecture:** 変更は `src/features/ashen-rampart/presentation/` と E2E に閉じる。ドメインの数値・プレイログの型（v10）は変えない。

**Tech Stack:** React 19, styled-components, Jest 30 + Testing Library, Playwright

**Spec:** `docs/superpowers/specs/2026-12-18-ashen-rampart-release-design.md`

## Global Constraints

- ゲームの数値（札・敵・台本・収入・`LIFE_INITIAL`=12・`DANGER_LIFE`=3）を変えない
- プレイログの型（`play-log-port.ts` の v10・`CURRENT_ITERATION`）は変えない。localStorage への記録は続ける
- 遊ぶ人に見える文言に「判定」「シード」「記録をコピー」「反復」「振り返りを記録」を出さない
- `any` 禁止、`dangerouslySetInnerHTML` 禁止、他 feature の参照禁止、コメントは日本語
- 色は `theme.ts` の `COLORS`／既存の色定数から選ぶ。色だけに頼らず数字・形でも伝える
- コミットは Conventional Commits・日本語。トレーラーは実際に作業したモデルの名義
- 重いテスト（`npm test` 全体 約229秒・E2E）はコントローラが回す。実装者は対象ファイルのテストだけ回す（`npx jest <path>`）

## Review Focus

1. 結果画面が出た直後に、勝敗の見出しと「デッキを組み直す」が押せる（メモ無しで終了・再挑戦できる）
2. 構築画面の予告のステージと、実際に戦うステージが一致する（シード欄を外した後も）
3. 「デッキを組み直す」で戻ると、新しい遠征（新しいステージの組）になる
4. `?seed=abc` や `?seed=` など不正な値でも画面が壊れず、自動のシードで遊べる
5. 体力バーの色が、罠・魔力炉など体力でないバーに付かない

---

### Task 1: 結果画面のメモ関門とコピーボタンを外す

**Files:** Modify `presentation/ExpeditionSummary.tsx`, `presentation/useExpedition.ts`, `presentation/ExpeditionView.tsx`（呼び出し側）／Delete `presentation/copy-log.ts`, `presentation/copy-log.test.ts`／Test `ExpeditionSummary.test.tsx`, `useExpedition.test.tsx`

- [ ] テスト: 遠征終了で描画した直後に `expeditionHeadline` の見出し（「遠征を踏破した」／「遠征は層N で潰えた」）、強化した札、「デッキを組み直す」「説明をもう一度見る」が出る
- [ ] テスト: textarea・「記録する」・「判定用の記録をコピー」・「遠征が終わった」が描画されない
- [ ] 実装: `isUnlocked`・`noteText`・`copyStatus` と関連 UI を外す。メモを記録する経路（`expedition_note` を書く関数・props）を外す。`exportLogJson` を結果画面へ渡す配線も不要なら外す
- [ ] 対象テストを通す・コミット

### Task 2: シード欄を画面から外し、隠し入口 `?seed=` を残す

**Files:** Modify `presentation/DeckBuilder.tsx`, `presentation/RoutePreview.tsx`, `presentation/BattleTopBand.tsx`, `presentation/StageView.tsx`, `presentation/AshenRampartGame.tsx`, `presentation/useAshenRampartGame.ts`（`runSeed` の配線）／Delete `SeedField.tsx`・`SeedField.test.tsx`、および前回シードの保存（SeedField 専用なら）。`seed-text.ts` は url-seed が使うので残す／Create `presentation/url-seed.ts`（+ test）

**Interfaces:** Produces `readSeedFromUrl(search: string): number | undefined` — `URLSearchParams` の `seed` が `parseSeedText`（`seed-text.ts`。残す）で数になり、かつ 1 以上 2147483647 以下（`createSeed` の値域。0 は SeededRandom に渡せない）なら返し、それ以外は `undefined`

- [ ] テスト（url-seed）: `?seed=123`→123、`?seed=`・`?seed=abc`・`?seed=-1`・`?seed=1.5`・`?seed=0`・`?seed=2147483648`・パラメータ無し→`undefined`
- [ ] テスト（DeckBuilder）: シードの入力欄・「前回のシードを使う」・「シードを数字で入れてください」が無い。開始ボタンは常に押せる（デッキ枚数の条件は既存のまま）
- [ ] テスト（RoutePreview）: 見出しが「この遠征で戦うステージ」で、「シード」の語が無い。予告は構築画面が持つシードから作られ、開始時にそのシードが遠征に渡る（既存の「予告と実際が一致」のテストを保つ）
- [ ] テスト（BattleTopBand）: シードのラベル・欄が無い
- [ ] テスト: 「デッキを組み直す」で構築画面へ戻ると、シードが作り直される（同じ値でない）。URL の seed がある場合の扱いは「最初の遠征だけ URL の値、組み直し後は自動」とする
- [ ] 実装・対象テストを通す・コミット

### Task 3: 城の体力をひと目でわかるようにする

**Files:** Modify `presentation/BattleTopBand.tsx`, `presentation/BoardTerrain.tsx`（Fort）, BoardTerrain に life を渡す呼び出し側／Test 各 test

- [ ] テスト（BattleTopBand）: 「砦 N / 12」の表示と、`role="progressbar"`・`aria-valuenow=N`・`aria-valuemax=12` の横棒。既存の危険表示（`isDanger`/`isLeaking`・「危険」）は保つ
- [ ] テスト（Fort）: 残り体力で `data-state` が `intact`（>半分）／`damaged`（≤6 かつ >`DANGER_LIFE`）／`critical`（≤`DANGER_LIFE`）に変わり、`damaged` はひび、`critical` はひび＋炎の形が加わる
- [ ] 実装・対象テストを通す・コミット

### Task 4: 守り手の体力バーを残りの割合で色分けする

**Files:** Modify `presentation/PlacedStatusBar.tsx`, `presentation/board-plates.ts`（バーの種類を判別できるように）／Test 各 test

- [ ] テスト: 守り手のバーは割合 >0.5 で緑、0.25< ≤0.5 で黄、≤0.25 で赤（`data-level` で検査）。罠・魔力炉・燠火のバーは今の色のまま（`data-level` 無し）
- [ ] 実装: バーの高さを 3px→5px。位置・重なり順の規則は変えない。色は既存の定数から（無ければ theme に名前付きで足す）
- [ ] 対象テストを通す・コミット

### Task 5: E2E を新しい画面に合わせ、禁止語を検査する

**Files:** Modify `e2e/ashen-rampart/*.spec.ts`・`layout-helpers.ts`（シード欄・メモ欄への依存を `?seed=` と結果の即時表示に置き換える）／Create `e2e/ashen-rampart/release-readiness.spec.ts`

- [ ] `release-readiness.spec.ts`: 構築→（テスト用の速い進め方は既存の spec に倣う）→結果画面で見出しと「デッキを組み直す」が即時に見える→押すと構築画面に戻り、もう一度始められる。構築・戦闘・結果の各画面の `innerText` に禁止語（判定・シード・記録をコピー・反復・振り返りを記録）が無い
- [ ] 既存 spec の書き換え（撮影系 `*-photos`・`layout-before` は grep-invert 対象なので、シード依存箇所を `?seed=` に置き換えるだけ）
- [ ] コミット（E2E の実行はコントローラ）
