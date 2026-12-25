# CLAUDE.md

WEB 版 Claude Code で作業するときの決まり。回答・ドキュメント・コミットメッセージ・PR 本文は日本語で書く。

## 正とする文書

- コーディング規約: [.clinerules](.clinerules) と [.agent/rules/typescript.md](.agent/rules/typescript.md)。ここには重複して書かない。
- ゲームの置き方と構造の検査: [README.md](README.md) の「ゲームの追加・取り外し」「構造の検査」。
- この文書の決まりが上の文書と食い違うときは、この文書を優先する。

## 環境

- Node 26（`.nvmrc`）と npm 12（CI と同じ）を使う。最初に `node -v` と `npm -v` を確かめる。
- 版が合わないときは、設定ファイルを書き換えたり版を下げたりせず、状況と選択肢を報告して止まる。
- 依存の導入は `npm ci`。

## 進め方

- TDD（Red → Green → Refactor）で進める。
- 完了を宣言する前に、検証コマンドを前景で実行して成功を確認する。
  - 全体: `npm run ci`（lint・check:site・check:architecture・型検査・テスト・ビルド。Node 26 で約2分30秒）
  - 作業中の絞り込み: `npx jest src/features/<id>`、`npx eslint src/features/<id> --max-warnings 0`
  - E2E を足したとき: `npx playwright test e2e/<id> --trace off`
- 1タスク＝1ブランチ＝1PR。区切りごとに commit と push をする。
- バックグラウンドのコマンドを残したままターンを終えない。
- GitHub の操作は、組み込みの道具か `gh api`（REST）を使う。

## 変更しないもの

- `.github/workflows/` は一切変更しない（この環境では push が拒否される）。
- 構造の検査の例外表（`scripts/architecture/exceptions.json`）に行を足さない。
- `src/shared/` と、ほかのゲームのフォルダは変更しない。必要が出たら、理由を添えて相談する。

## PR 本文の形式

1. 変更概要
2. 受け入れ条件の充足状況
3. 検証結果の抜粋
4. 人が確認すべき点（最大3つ）

## 百鬼うつし（hyakki-yoi／hyakki-akatsuki）

- 仕様は [.docs/hyakki-20261225-01/](.docs/hyakki-20261225-01/) にある。`design.md` と `decisions.md` が食い違うときは `decisions.md` を正とする。
- 2本を別々のセッションで並行して追加する。各セッションが変更してよいのは次だけ。
  - 自分のゲームのフォルダ（`src/features/<id>/`）
  - e2e の該当フォルダ（`e2e/<id>/`）
  - `.docs/hyakki-20261225-01/` の自分の文書
- `src/games.ts`、README のゲーム一覧、`npm run generate:site` の出力は「登録の PR」でだけ変更する。
- `src/games.ts` に登録されていないゲームのファイルは、`npm run check:architecture` が `unreachable` として失敗させる。自分のゲームが main に登録されていないときは、例外表に足さず、報告して相談する。
- コンフリクトしたら main を取り込み、`npm run generate:site` をやり直す。
