# クイズコンテンツ

## 問題データ概要

- **全477問 + 解説付き**: 各問題に1-2文の簡潔な解説を収録
- **17ジャンルのタグシステム**: スクラム、テスト、設計原則、CI/CD など幅広い領域をカバー
- **ジャンル別成績分析**: 結果画面でジャンルごとの正答率を色分け表示、苦手ジャンルを可視化

## スプリント工程とジャンルの対応

| 工程 | 対応ジャンル |
|------|-------------|
| 計画 (planning) | スクラム、アジャイル、見積もり、バックログ |
| 実装 (impl1/impl2) | 設計原則、デザインパターン、データ構造、プログラミング |
| テスト (test1/test2) | テスト、コード品質、CI/CD |
| リファインメント | リファクタリング、コード品質、バックログ |
| レビュー | リリース、チーム、スクラム |
| 緊急対応 | インシデント、SRE |

## カテゴリ別問題数

| カテゴリ | ファイル | 問題数 |
|----------|---------|--------|
| プランニング | `domain/quiz/questions/planning.json` | 77問 |
| 実装1 | `domain/quiz/questions/impl1.json` | 73問 |
| 実装2 | `domain/quiz/questions/impl2.json` | 68問 |
| テスト1 | `domain/quiz/questions/test1.json` | 55問 |
| テスト2 | `domain/quiz/questions/test2.json` | 55問 |
| リファインメント | `domain/quiz/questions/refinement.json` | 55問 |
| レビュー | `domain/quiz/questions/review.json` | 47問 |
| 緊急対応 | `domain/quiz/questions/emergency.json` | 47問 |
| **合計** | | **477問** |

## 17ジャンル（タグ）一覧

タグマスタ定義は `domain/quiz/questions/tag-master.ts` に格納:

| # | タグ（日本語） | タグキー | 問題数 |
|---|--------------|---------|--------|
| 1 | スクラム | `scrum` | 54問 |
| 2 | アジャイル | `agile` | 25問 |
| 3 | 見積もり | `estimation` | 24問 |
| 4 | バックログ | `backlog` | 48問 |
| 5 | 設計原則 | `design-principles` | 26問 |
| 6 | デザインパターン | `design-patterns` | 25問 |
| 7 | データ構造 | `data-structures` | 24問 |
| 8 | プログラミング | `programming` | 24問 |
| 9 | テスト | `testing` | 79問 |
| 10 | コード品質 | `code-quality` | 27問 |
| 11 | CI/CD | `ci-cd` | 25問 |
| 12 | リファクタリング | `refactoring` | 24問 |
| 13 | リリース | `release` | 24問 |
| 14 | チーム | `team` | 34問 |
| 15 | インシデント | `incident` | 30問 |
| 16 | SRE | `sre` | 26問 |
| 17 | AI活用 | `ai` | 32問 |

> 各問題は複数タグを持つため、タグ別合計は総問題数（477問）とは一致しません。
