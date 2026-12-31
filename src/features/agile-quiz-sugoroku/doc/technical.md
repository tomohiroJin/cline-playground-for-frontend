# 技術詳細

## アーキテクチャ

DDD（ドメイン駆動設計）+ クリーンアーキテクチャを採用。

```
依存方向: presentation → infrastructure → domain
          presentation → domain
```

- `domain/` は層の外（`infrastructure/`・`presentation/`・`assets/`）を参照しない。問題・物語・定数も `domain/` に置く
- 層の規則はリポジトリ共通の `npm run check:architecture`、このゲームの置き場所の規則は `__tests__/architecture.test.ts` で確かめる

## ファイル構成

テストは対象と同じフォルダの `*.test.ts(x)` に置く（下の図では省略）。

```
src/features/agile-quiz-sugoroku/
  manifest.ts               # ゲームの登録情報
  README.md                 # 機能概要
  assets/                   # カード画像とゲーム内の画像
  domain/                   # ドメイン層（React・保存・音に触れない）
    constants/              # 定数・設定
      game-config.ts        # CONFIG, SPRINT_OPTIONS, INITIAL_GAME_STATS
      events.ts             # EVENTS, EMERGENCY_EVENT
      grades.ts             # GRADES, getGrade, getSummaryText
      colors.ts             # COLORS, getColorByThreshold
      index.ts              # まとめて参照する窓口
    types/                  # 型定義（GamePhase, TagStats, SavedGameResult 等）
    game/                   # ゲーム進行（イベント生成、スプリント要約）
    quiz/                   # クイズ（問題選択、回答評価、コンボ、タグ統計、デイリー、復習）
      questions/            # クイズ問題データ
        index.ts            # カテゴリ別問題データの集約
        tag-master.ts       # 17ジャンルのタグマスタ定義
        *.json              # 各カテゴリ問題データ（計477問）
    scoring/                # 難易度設定、難易度を加味したグレード
    team/                   # チーム分類
    achievement/            # 実績判定（20個）
    narrative/              # キャラクターと物語
      character-profiles.ts     # キャラクタープロフィール
      character-reactions.ts    # キャラクターリアクション（状況別コメント・ヒント）
      character-narrative.ts    # キャラクターナラティブ（スプリント開始/振り返り時の会話）
      character-genre-map.ts    # キャラクター×ジャンルマッピング
      story-data.ts             # ストーリーデータ（8スプリント分）
      ending-data.ts            # エンディングデータ（共通 + 6エピローグ）
    testing/                # テスト用ファクトリ
  infrastructure/           # インフラ層（副作用を集約）
    storage/                # 保存（Port/Adapter パターン）
      storage-port.ts       # StoragePort インターフェース
      local-storage-adapter.ts  # localStorage 実装
      game-repository.ts    # ゲーム結果
      history-repository.ts # 履歴
      achievement-repository.ts # 実績
      lifetime-totals-repository.ts # 通算の成績（累計で数える実績用）
      save-repository.ts    # セーブ
      seen-story-repository.ts  # 見た物語
      settings-repository.ts    # 設定（サウンド ON/OFF）
      challenge-repository.ts   # チャレンジモードのハイスコア
      daily-quiz-repository.ts  # デイリークイズの結果
      daily-quiz-service.ts     # DailyQuizRepository を localStorage につないだ関数
      study-progress-repository.ts  # 勉強会モードの進捗
      wrong-answer-repository.ts    # 誤答
      bookmark-repository.ts    # ブックマーク
      test-helpers/         # テスト用のメモリ上の保存先
    audio/                  # 音
      sound.ts              # Tone.js による効果音・BGM
      audio-actions.ts      # ゲームの出来事と音の対応
  presentation/             # プレゼンテーション層（UI）
    AgileQuizSugorokuPage.tsx   # ページ（画面の切り替えと各フックの接続）
    images.ts               # 画像アセット一元管理
    components/             # UI コンポーネント
      screens/              # 画面コンポーネント
        TitleScreen.tsx     # タイトル画面
        SprintStartScreen.tsx   # スプリント開始画面
        RetrospectiveScreen.tsx # 振り返り画面
        StudySelectScreen.tsx   # 勉強会モード選択
        StudyScreen.tsx     # 勉強会モード学習
        StudyResultScreen.tsx   # 勉強会モード結果
        ReviewSelectScreen.tsx  # 復習モードの対象選択
        DailyQuizScreen.tsx # デイリークイズ
        HistoryScreen.tsx   # 履歴画面
        StoryScreen.tsx     # ストーリー画面
        AchievementScreen.tsx   # 実績画面
        ChallengeResultScreen.tsx   # チャレンジ結果画面
        QuizScreen/         # クイズ画面（OptionsPanel, QuizResult 等）
        ResultScreen/       # 結果画面（GradeDisplay, StatsPanel, GenreAnalysis 等）
        GuideScreen/        # ガイド画面（GuideSection, ImageWithFallback 等）
        ChallengeQuizScreen/    # チャレンジクイズ画面
      CharacterReaction.tsx # キャラクターリアクション
      SugorokuBoard.tsx     # すごろくボード
      ParticleEffect.tsx    # パーティクルエフェクト
      ...その他パーツコンポーネント
    hooks/                  # React カスタムフック
      use-sprint-flow.ts    # 通常モードの進行（ストーリー〜結果）
      save-game-result.ts   # 終了時の判定と、結果・履歴・実績の保存
      use-challenge-flow.ts # チャレンジモードの進行
      use-study-flow.ts     # 勉強会モード・復習モードの進行
      use-game.ts           # 通常ゲーム状態管理
      use-game-reducer.ts   # Reducer パターンによる状態管理
      use-study.ts          # 勉強会モード・復習モード
      use-challenge.ts      # チャレンジモード（1ミス即終了）
      use-countdown.ts      # カウントダウンタイマー
      use-fade.ts           # フェードアニメーション
      use-keys.ts           # キーボード入力
      use-quiz-keys.ts      # クイズ画面のキー操作
      use-quiz-feedback.ts  # 回答後の演出
      use-character-comment.ts  # キャラクターコメント
    styles/                 # スタイル定数・styled-components
      design-tokens.ts      # デザイントークン
      fonts.ts              # フォント設定
      sr-only.ts            # 読み上げ専用のスタイル
      animations.ts         # アニメーション
      common.ts             # 共通スタイル
      layout.ts             # レイアウト
      quiz.ts               # クイズ画面スタイル
      result.ts             # 結果画面スタイル
      story.ts              # ストーリー画面スタイル
  __tests__/                # 構造のテスト
```

## 状態管理

- React Hooks（`useState`, `useCallback`, `useMemo`, `useRef`）
- `useGameReducer`: Reducer パターンで 14 個の useState を統合
- カスタムフック（`useGame`, `useStudy`, `useChallenge`, `useCountdown`, `useFade`, `useKeys`）で関心を分離

## データ永続化（localStorage）

| キー | 用途 | 管理クラス |
|------|------|-----------|
| `aqs_last_result` | 最新ゲーム結果 | `GameResultRepository` |
| `aqs_history` | プレイ履歴（最大10件。難易度も残す） | `HistoryRepository` |
| `aqs_lifetime_totals` | 通算の成績（遊び終えた回数・累計正解数・出たチームタイプ）。無ければ `aqs_history` の合計から始める | `LifetimeTotalsRepository` |
| `aqs_save_state` | セーブ/ロード | `SaveRepository` |
| `aqs_achievements` | 実績進捗 | `AchievementRepository` |
| `aqs_challenge_highscore` | チャレンジモードハイスコア | `ChallengeRepository` |
| `aqs_daily` | デイリークイズ日別結果 | `DailyQuizRepository`（`infrastructure/storage/daily-quiz-service.ts` 経由） |
| `aqs_settings` | 設定（サウンド ON/OFF） | `SettingsRepository` |
| `aqs_seen_stories` | 見た物語の番号（次から飛ばす） | `SeenStoryRepository` |
| `aqs_study_total_answered` | 勉強会モードの累計回答数 | `StudyProgressRepository` |
| `aqs_wrong_answers` | 誤答（最大50件） | `WrongAnswerRepository` |
| `aqs_bookmarks` | ブックマーク | `BookmarkRepository` |

## 設計原則

- **ドメイン層は純粋関数**: React, localStorage, Tone.js に触れない。乱数と時刻も自分では取らず、呼ぶ側から受け取る
- **副作用はインフラ層に隔離**: 保存は Port/Adapter パターンで抽象化、音は `AudioActions` を通す
- **DI（依存性注入）**: リポジトリは保存先を、`useGame` は `AudioActions` を引数で受け取る
- **テスタビリティ**: 乱数は `randomFn` パラメータで注入する

## カバレッジ目標

| 対象 | Statements | Branches | Functions | Lines |
|------|-----------|----------|-----------|-------|
| domain/ | ≥85% | ≥70% | ≥85% | ≥85% |
| 全体 | ≥50% | ≥35% | ≥45% | ≥50% |
