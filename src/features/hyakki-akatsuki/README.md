# 百鬼うつし・暁 ― 辻をやり過ごす（仮題）

百鬼夜行の行列をやり過ごす、7×7 盤面のターン制の位置取りゲーム。

- 仕様: [.docs/hyakki-20261225-01/](../../../.docs/hyakki-20261225-01/)（`design.md` と `decisions.md` が食い違うときは `decisions.md` を正とする）
- 進め方: リポジトリ直下の [CLAUDE.md](../../../CLAUDE.md)

## いまできること（最初の縦切り）

亥の刻（美福門の前）の盤面で、行列1体（鬼）をやり過ごして12手生き延びる。

- 1手の流れ: 上下左右に1マス動く、または待機する → 鬼が道筋を1マス進む → 危険マス（鬼のいるマスと周囲8マス）にいれば見つかって終わり。
- 操作: 隣のマスをタップ、矢印キー、WASD。待機は「どっこいしょ」ボタン。
- 朱の斜線と「×」の角印が「次の手で危険になるマス」。
- 上の1列は築地塀と門で、入れない。
- 乱数は使わない。同じ入力列からは、いつも同じ結果になる。

見覚え、得点、御札、ほかの妖怪、子・丑・寅の刻、盤面生成、日替わり、保存、文章はまだ無い。

## 構成

| 場所 | 中身 |
|---|---|
| `domain/position.ts` | 座標と上下左右の移動 |
| `domain/boar-hour.ts` | 亥の刻の盤面（手数、開始位置、地形、固定の道筋）。仮の値はここに集める |
| `domain/danger.ts` | 手数から決まる行列の位置と危険マス |
| `domain/turn.ts` | 1手の解決（純粋関数 `resolveTurn`） |
| `presentation/hooks/use-akatsuki-game.ts` | 状態の保持とキーボード入力 |
| `presentation/components/Board.tsx` | 盤面の表示とタップ |
| `presentation/colors.ts` | 色の値と明暗比の計算 |
| `presentation/HyakkiAkatsukiPage.tsx` | ページ |

## E2E で使う属性

- マス: `data-x`・`data-y`（左上が 0,0。x は東へ、y は南へ増える）、`data-terrain`、次の手で危険なら `data-danger="next"`
- プレイヤー: `data-piece="player"`
- 妖怪: `data-piece="yokai"` と `data-yokai="oni"`
- 画面全体: `data-status`（`playing`／`survived`／`caught`）

## 検証

```
npx jest src/features/hyakki-akatsuki
npx eslint src/features/hyakki-akatsuki --max-warnings 0
npx playwright test e2e/hyakki-akatsuki --trace off
```
