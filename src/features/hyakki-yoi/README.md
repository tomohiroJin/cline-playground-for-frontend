# 百鬼うつし・宵 ― 絵巻を写す（仮題）

妖怪の絵巻を写すお絵かきロジック（ノノグラム）。いまは名簿の先頭3体（鬼・火・傘、いずれも 10×10）を順に解ける。

- 仕様: [.docs/hyakki-20261225-01/](../../../.docs/hyakki-20261225-01/)（`design.md` と `decisions.md` が食い違うときは `decisions.md` を正とする）
- 進め方: リポジトリ直下の [CLAUDE.md](../../../CLAUDE.md)

## 遊び方（いまの範囲）

- 盤面の上と左の数字は、その列・行で塗るマスの連なりの長さを表す。
- マスをクリック／タップすると、「塗／×」の切り替えで選んでいる印を置く。同じ印をもう一度置くと消える。
- ×印は、右クリックと X キー（マスにフォーカスした状態）でも置ける。×は「ここは塗らない」の覚え書きで、完成判定には数えない。
- すべての行と列の塗りが数字と一致すると「完成 ― 名前」と表示し、盤面を固定する。判定は数字との一致で行い、答えの絵とは照合しない。
- 前の問題を解くと次の問題が開く。保存はまだ無いので、ページを開き直すと最初からになる。

## 構成

| 場所 | 中身 |
|------|------|
| `domain/grid.ts` | 絵（答えの盤面）の型 |
| `domain/clues.ts` | 数字（行・列のヒント）の算出 |
| `domain/board.ts` | 印（塗り・×）を置く盤面と、完成判定 |
| `domain/solver.ts` | ソルバ。1行の推論（動的計画法）と、全行→全列の掃引のくり返し。難易度＝進んだ掃引の回数 |
| `domain/quality.ts` | 品質ゲート 1〜5 の検査 |
| `domain/puzzles.ts` | 収録する問題（ドット絵）。絵は初稿 |
| `domain/session.ts` | 進行（選んでいる問題、問題ごとの盤面、開いているか） |
| `presentation/NonogramBoard.tsx` | 盤面（数字の見出しと、ボタンのマス） |
| `presentation/ModeSwitch.tsx` | 「塗／×」の切り替え |
| `presentation/PuzzleTabs.tsx` | 問題の切り替え |
| `presentation/HyakkiYoiPage.tsx` | ページ |
| `presentation/theme.ts` | 色と大きさ |

## 問題（ドット絵）を足す・直すとき

1. `domain/puzzles.ts` の絵を `#`（塗る）と `.`（塗らない）で書く。
2. `npx jest src/features/hyakki-yoi/domain/puzzles` を通す。design.md「問題の品質ゲート」の 1〜6 を検査する。
   - 1 推論だけで解ける／2 塗りの比率 30〜70%／3 空の行・列の本数／4 最初の掃引で1マス以上確定／5 市松模様と孤立マスの数／6 収録順が難易度の昇順
3. ゲート 7〜9（謎かけ・解説文・護符の紋・名簿の期待値）は、文章や護符の紋を入れるときに足す。

## テスト

```bash
npx jest src/features/hyakki-yoi
npx eslint src/features/hyakki-yoi --max-warnings 0
npx playwright test e2e/hyakki-yoi --trace off
```

## まだ無いもの

残り9問（15×15 を含む）、見立てと朱印、絵巻、護符の紋、保存、文章、なぞり入力、元に戻す、キーボードの十字カーソル、開発用の描画ページ。
