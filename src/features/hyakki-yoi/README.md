# 百鬼うつし・宵 ― 絵巻を写す（仮題）

妖怪の絵巻を写すお絵かきロジック（ノノグラム）。いまは「最初の縦切り」として、5×5 の固定問題を1問、塗って完成判定が出るところまでがある。

- 仕様: [.docs/hyakki-20261225-01/](../../../.docs/hyakki-20261225-01/)（`design.md` と `decisions.md` が食い違うときは `decisions.md` を正とする）
- 進め方: リポジトリ直下の [CLAUDE.md](../../../CLAUDE.md)

## 遊び方（いまの範囲）

- 盤面の上と左の数字は、その列・行で塗るマスの連なりの長さを表す。
- マスをクリック／タップすると塗る。もう一度選ぶと元に戻る。
- すべての行と列が数字と一致すると「完成」と表示する。判定は数字との一致で行い、答えの絵とは照合しない。

## 構成

| 場所 | 中身 |
|------|------|
| `domain/grid.ts` | 盤面の型 |
| `domain/clues.ts` | 数字（行・列のヒント）の算出 |
| `domain/board.ts` | 空の盤面の作成、マスの塗りの反転、完成判定 |
| `domain/first-puzzle.ts` | 5×5 の固定問題（傘の形）。12問の本番データを入れるときに差し替える |
| `presentation/NonogramBoard.tsx` | 盤面（数字の見出しと、ボタンのマス） |
| `presentation/HyakkiYoiPage.tsx` | ページ。盤面の状態を持ち、完成を表示する |
| `presentation/theme.ts` | 色とマスの大きさ |

## テスト

```bash
npx jest src/features/hyakki-yoi
npx eslint src/features/hyakki-yoi --max-warnings 0
npx playwright test e2e/hyakki-yoi --trace off
```

## まだ無いもの

12問の問題データ、ソルバ、見立てと朱印、絵巻、護符の紋、保存、文章、×印・なぞり入力・キーボードの十字カーソル。
