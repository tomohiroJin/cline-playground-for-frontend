# 百鬼うつし・暁 ― 辻をやり過ごす（仮題）

百鬼夜行の行列をやり過ごす、7×7 盤面のターン制の位置取りゲーム。

- 仕様: [.docs/hyakki-20261225-01/](../../../.docs/hyakki-20261225-01/)（`design.md` と `decisions.md` が食い違うときは `decisions.md` を正とする）
- 進め方: リポジトリ直下の [CLAUDE.md](../../../CLAUDE.md)

## いまできること

亥の刻（美福門の前）の盤面で、行列4体（鬼・傘・目・狐）をやり過ごしながら形を見覚えて、12手生き延びる。

- 1手の流れ:
  1. 上下左右に1マス動く、または待機する。
  2. 行列の全員が道筋を1マス進む。
  3. 危険マスにいれば、見つかって終わり。
  4. 見つからず、上下左右の隣に妖怪がいれば、その形を見覚える。見覚えた妖怪は「!」が付き、次の1手だけ上下左右の隣も危険になる。
- 危険マス（どの妖怪も、自分のいるマスを含む）:

  | 札 | 危険マス |
  |---|---|
  | 鬼 | 周囲8マス |
  | 傘 | 進行方向の前方2マス |
  | 目 | 視線の先2マス。視線は0手目が北で、毎手、時計回りに90度回る |
  | 狐 | 斜め4マス |

- 得点: 新しい種の見覚え 100、見覚え済みの種にもう一度 10、2手以上続けて見覚えたら 10 × 連続回数、刻を生き延びる 50。
- 操作: 隣のマスをタップ、矢印キー、WASD。待機は「どっこいしょ」、やり直しは「もう一度」。
- 朱の斜線と「×」の角印が「次の手で危険になるマス」。妖怪の札にマウスを乗せるか長押しすると、その妖怪のぶんだけを破線で囲む。
- 上の1列は築地塀と門で、入れない。
- 乱数は使わない。同じ入力列からは、いつも同じ結果になる。

御札、辻の妖怪、子・丑・寅の刻、盤面の生成と可解性の判定、最善点、日替わり、図鑑文などの文章、ゲームの保存はまだ無い。

## 判定用のログ

面白さの判定（`design.md` 6章）のために、手番ごとの記録を localStorage の `hyakki-akatsuki:v1:play-log` に残す（直近30回ぶん）。

- 1手番の記録: `step`（何手目）、`action`（打った手）、`safeMoves`（打つ前に選べた、見つからない手の数）、`memorizeMoves`（そのうち見覚えできる手の数）、`sighted`（その手で見覚えた妖怪）
- `/hyakki-akatsuki?dev=1` で開くと、盤面の下に集計が出る。「分かれていた手番」は、見覚えできる手と、見覚えにならない安全な手の両方があった手番（`memorizeMoves > 0` かつ `safeMoves > memorizeMoves`）。
- 消すときは、ブラウザの開発者ツールでこのキーを削除する。

## 構成

| 場所 | 中身 |
|---|---|
| `domain/position.ts` | 座標と上下左右の移動 |
| `domain/yokai.ts` | 妖怪ごとの危険マスの形 |
| `domain/boar-hour.ts` | 亥の刻の盤面（手数、開始位置、地形、固定の道筋、行列の顔ぶれと出発の時差）。仮の値はここに集める |
| `domain/danger.ts` | 手数から決まる行列の位置と危険マス、隣にいる妖怪 |
| `domain/score.ts` | 得点の値と、見覚えの得点 |
| `domain/turn.ts` | 1手の解決（純粋関数 `resolveTurn`） |
| `domain/choices.ts` | 手番ごとの、安全な手と見覚えできる手の数 |
| `application/session.ts` | 1回のプレイ（状態と手番の記録を進める） |
| `application/play-log.ts` | プレイログの形、追記、集計 |
| `infrastructure/play-log-storage.ts` | プレイログの localStorage への読み書き |
| `presentation/hooks/` | 状態の保持・キーボード入力・ログの保存、危険範囲を見る妖怪の選択 |
| `presentation/components/` | 盤面、開発用のログ表示 |
| `presentation/HyakkiAkatsukiPage.tsx` | ページ |

## E2E で使う属性

- マス: `data-x`・`data-y`（左上が 0,0。x は東へ、y は南へ増える）、`data-terrain`、次の手で危険なら `data-danger="next"`、見ている妖怪の危険範囲なら `data-range="<妖怪>"`
- プレイヤー: `data-piece="player"`
- 妖怪: `data-piece="yokai"` と `data-yokai="oni|kasa|me|kitsune"`。気づかれていれば `data-alerted="true"`
- 得点: `data-testid="score"`。見覚えた札: `data-memorized="<妖怪>"`
- 画面全体: `data-status`（`playing`／`survived`／`caught`）

## 検証

```
npx jest src/features/hyakki-akatsuki
npx eslint src/features/hyakki-akatsuki --max-warnings 0
npx playwright test e2e/hyakki-akatsuki --trace off
```
