# アーキテクチャ・技術詳細

## ファイル構成

```
src/features/air-hockey/
  core/
    physics.ts            # 物理演算（衝突判定、速度計算）
    ai.ts                 # CPU AI ロジック（3段階難易度、壁反射予測、キャラ別プロファイル）
    entities.ts           # エンティティ定義（パック、マレット、マレット間衝突判定）
    items.ts              # アイテムシステム（6種）
    sound.ts              # 効果音・BGM 生成（Web Audio API）
    config.ts             # ゲーム設定（ステージ、アイテム、2v2ゴールサイズ定義）
    constants.ts          # 定数（キャンバス、物理、CPU、フィーバー、カムバック、ゾーン境界）
    types.ts              # 型定義
    achievements.ts       # 実績システム（定義・判定・localStorage 管理）
    audio-settings.ts     # 音量設定（localStorage 管理）
    canvas-fonts.ts       # Canvas 描画用フォントスタック（S9-V-4: DOM と統一した Inter + Noto Sans JP）
    characters.ts         # キャラクター定義（主人公・対戦相手・リアクション・ALWAYS_UNLOCKED_IDS）
    design-tokens.ts      # air-hockey 固有デザイントークン（S9-D: 既存 shared/styles/tokens/ を参照し AH_TOKENS に集約）
    i18n-strings.ts       # Canvas / UI 表示文字列の一元管理（S9-V-3: AH_STRINGS、将来の多言語対応準備）
    daily-challenge.ts    # デイリーチャレンジ（シード生成・ルール・結果保存）
    dialogue-data.ts      # ストーリーモード第1章ダイアログデータ
    difficulty-adjust.ts  # 難易度オートアジャスト（連勝/連敗判定）
    gamepad.ts            # Gamepad API ラッパー（readGamepad・非線形カーブ・デッドゾーン）
    keyboard.ts           # キーボード操作（P1/P2 キーマッピング分離・移動計算）
    pair-match-logic.ts   # 2v2 ペアマッチロジック（マレット配列・ゴール判定・ally AI 座標反転・teamRole調整・スコア差動的調整）
    character-ai-profiles.ts # キャラ別 AI プロファイル（9パラメータ: sidePreference/defenseStyle/deflectionBias/reactionDelay/teamRole 等）
    story.ts              # ストーリー進行管理（保存・読込・リセット・解放判定）
    story-balance.ts      # ステージ別バランス設定・AI プリセット・味方CPU補正（buildAllyAiConfig）
    chapter2-dialogue-data.ts # 第2章ダイアログ・ステージ定義（CHAPTER_2_STAGES）
    unlock.ts             # フィールド/アイテムアンロック（条件・状態管理）
  hooks/
    useInput.ts           # マウス/タッチ入力ハンドリング
    useReducedMotion.ts   # prefers-reduced-motion の状態を返すフック（S9-D: 各コンポーネントの一元化）
    useKeyboardInput.ts   # キーボード入力（isMultiPlayerMode でキーマッピング切替）
    useMultiTouchInput.ts # マルチタッチ入力（2P/2v2 用画面分割）
    useGamepadInput.ts    # ゲームパッド入力管理（接続/切断イベント・トースト通知）
    useCharacterDex.ts    # キャラクター図鑑管理
    useImagePreloader.ts  # 画像プリロード
  presentation/
    AirHockeyGame.tsx     # メインコンポーネント（プレゼンテーション層・Hook に委譲）
    hooks/
      useGameLoop.ts      # ゲームループ（フェーズ管理、物理更新、描画、Gamepad入力、FPSカウンター）
      useGameMode.ts      # ゲームモード管理（free/story/2p/2v2/daily + キャラ・難易度・enemy ControlType）
      useScreenNavigation.ts # 画面遷移管理
      useResultProcessing.ts # リザルト処理
      useAudioManager.ts  # 音声管理
      useUIOverlayState.ts   # モーダル/オーバーレイ表示状態管理（S8-1）
      useStoryScreen.ts      # ストーリーモード固有の派生データ（S8-1）
      useFreeBattleScreen.ts # フリーバトル固有の AI 設定・キャラリスト（S8-1）
      usePairMatchSetup.ts   # 2v2 ペアマッチのデフォルトキャラ算出（S8-1）
      useGameHandlers.ts     # 全画面遷移イベントハンドラの集約（S8-1）
  components/
    CanvasLiveRegion.tsx  # Canvas 内容をスクリーンリーダーに露出（S9-V-2: aria-live DOM 同期）
    Field.tsx             # フィールド描画（Canvas、シェイク）
    ResultScreen.tsx       # リザルト画面（1v1/2P/2v2 対応、4体立ち絵、チーム区切り）
    Scoreboard.tsx         # スコアボード（ポーズボタン）
    TitleScreen.tsx        # タイトル画面（設定選択、実績、デイリー、ペアマッチ）
    TeamSetupScreen.tsx    # ペアマッチ設定画面（キャラ選択、CPU/人間切替）
    team-setup-screen-styles.ts # TeamSetupScreen スタイル定義
    FreeBattleCharacterSelect.tsx # フリー対戦キャラ選択
    CharacterSelectScreen.tsx  # キャラクター選択画面（2P 対戦）
    VsScreen.tsx           # VS 画面（1v1/2v2 対応、チームラベル、reduced-motion）
    AchievementList.tsx    # 実績一覧モーダル
    DailyChallengeScreen.tsx # デイリーチャレンジ画面
    SettingsPanel.tsx      # 設定パネルモーダル（音量調整）
    DialogueOverlay.tsx    # ダイアログオーバーレイ（ストーリーモード）
    StageSelectScreen.tsx  # ステージ選択画面（ストーリーモード）
    Transition.tsx         # 画面トランジション
    Tutorial.tsx           # チュートリアルオーバーレイ
    screen-layout.ts       # 画面共通レイアウトスタイル
  renderer.ts             # Canvas 描画（トレイル、グロー、パーティクル、フィーバー演出等）
  styles.ts               # スタイル定義（レスポンシブ対応）
  index.ts                # barrel export
src/features/air-hockey/presentation/AirHockeyPage.tsx  # ページコンポーネント
```

## 状態管理

- React Hooks（`useState`, `useRef`, `useEffect`）
- カスタムフック（`useGameLoop`, `useInput`, `useKeyboardInput`）でゲームループと入力を分離
- `useRef` でゲームループの状態をフレーム間で保持
- localStorage でハイスコア、実績、音量設定、アンロック状態、デイリーチャレンジ結果を永続化

## 2P 対戦のアーキテクチャ

### 入力分離

`keyboard.ts` で 1P（矢印キー）と 2P（WASD）のキーマッピングを分離:
- `PLAYER1_KEY_MAP`: 矢印キーのみ
- `PLAYER2_KEY_MAP`: WASD のみ
- `updateKeyboardStateForPlayer()`: プレイヤー別に独立したキー状態を管理
- `calculateKeyboardMovement()`: `playerSlot` に応じて Y 軸クランプ範囲を切替（1P: 下半分、2P: 上半分）

### ゲームループの 2P 分岐

```
gameMode === '2p-local' の場合:
  AI 更新をスキップ → WASD 入力で CPU マレット位置を更新
gameMode !== '2p-local' の場合:
  従来の CPU AI でマレット位置を更新
```

### レイヤー配置

| レイヤー | 2P 対戦関連 |
|---------|------------|
| domain | `PlayerSlot` 型 |
| application | `TwoPlayerBattleUseCase`（スコア・勝敗管理） |
| presentation | `useGameMode`（キャラ選択状態）、`useGameLoop`（2P 入力分岐） |
| components | `CharacterSelectScreen`、`TitleScreen`（2P ボタン）、`ResultScreen`（2P 表示） |

## 使用技術

| 技術 | 用途 |
|------|------|
| Canvas 2D | リアルタイム物理演算＆描画 |
| Web Audio API | 効果音・BGM の動的生成 |
| 物理演算 | 衝突判定（円-円、円-壁）、反射、摩擦 |
| AI | 難易度に応じた CPU 戦略（Easy: ブレ＋低速、Normal: 予測＋積極性、Hard: 壁反射予測＋ポジショニング） |
| CSS Transform | 画面シェイク、レスポンシブスケーリング |

## テスト

プロジェクト全体で 617 スイート / 約 7900+ tests（S9 までの累計）。

| テストファイル | 対象 |
|--------------|------|
| `core/phase1.test.ts` | レスポンシブ・カウントダウン・シェイク・速度ビジュアル・BGM・サウンド改善 |
| `core/phase2.test.ts` | ポーズ・新アイテム・コンボ・カムバック・統計 |
| `core/phase3.test.ts` | 実績・音量設定・チュートリアル |
| `core/phase4.test.ts` | キーボード操作・難易度調整・アンロック・デイリーチャレンジ |
| `core/AI.test.ts` | AI ロジック |
| `core/ai-configurable.test.ts` | AI 設定可能インターフェース |
| `core/Physics.test.ts` | 物理演算 |
| `core/entities.test.ts` | エンティティ（マレット-マレット衝突の AABB 事前除外を含む） |
| `core/items.test.ts` | アイテムシステム |
| `core/characters.test.ts` | キャラクターデータ整合性 |
| `core/story.test.ts` | ストーリー進行ロジック |
| `core/dialogue-data.test.ts` | ダイアログデータ整合性 |
| `core/story-mode.test.ts` | ストーリーモード統合テスト |
| `core/story-balance.test.ts` | バランス設定テスト |
| `core/integration.test.ts` | クロスモジュール統合テスト |
| `core/visual-effects.test.ts` | ヒットストップ・スローモーション |
| **`core/design-tokens.test.ts`**（S9-D） | AH_TOKENS と既存グローバルトークン参照の整合性 |
| **`core/i18n-strings.test.ts`**（S9-V-3） | AH_STRINGS の定数検証 |
| **`core/canvas-fonts.test.ts`**（S9-V-4） | Inter / Noto Sans JP / 絵文字フォールバックと debugInfo 分離 |
| **`core/perf-probe.test.ts`**（S9-C1） | FPS / p50/p95/p99 / TBT / DPR 計算 |
| **`hooks/useReducedMotion.test.ts`**（S9-D） | matchMedia イベント購読 |
| **`components/CanvasLiveRegion.test.tsx`**（S9-V-2） | aria-live / aria-atomic 属性、role を付けない検証 |
| `components/StageSelectScreen.test.tsx` | ステージ選択画面 |
| `components/DialogueOverlay.test.tsx` | ダイアログオーバーレイ |
| `components/VsScreen.test.tsx` | VS 画面（2v2 モバイル + aria-label） |
| `chapter2-dialogue-data.test.ts` | 第 2 章ダイアログ + S9-S 補強検証 |

### E2E / VRT（S9-V-1 / S9-C1-3）

| ファイル | 対象 |
|---|---|
| `e2e/air-hockey-visual.spec.ts` | 4 viewport × 主要画面の VRT スクショ比較 + scrollWidth 検証 |
| `e2e/air-hockey-perf.spec.ts` | PerfProbe スナップショット取得（`npm run test:e2e:perf`） |

### 補助スクリプト（S9-B2）

| ファイル | 対象 |
|---|---|
| `scripts/air-hockey/audit-portrait-fringe.ts` | ポートレート画像の白フリンジ・黒ずみ検出（閾値 2%） |
| `scripts/__tests__/audit-portrait-fringe.test.ts` | 純粋関数部分の単体テスト |

## リファクタリング方針（CR-06）

### AirHockeyGame.tsx の分割案

`AirHockeyGame.tsx` は 600 行超に肥大化しており、画面追加に伴い保守性が低下している。
以下のカスタムフックへの段階的な分離を推奨する。

| フック名 | 責務 | 抽出対象 |
|----------|------|----------|
| `useScreenTransition` | 画面遷移の状態管理 | `screen`, `setScreen`, 遷移ハンドラ群 |
| `useStoryMode` | ストーリーモード固有ロジック | `currentStage`, `storyProgress`, ストーリー関連ハンドラ |
| `useGameScores` | スコアの ref/state 二重管理の統合 | `scoreRef`, `scores`, スコア更新ロジック |
| `useGameLoop` | ゲームループ・描画 | `canvasRef`, `gameRef`, 描画ループ |

**注意**: 影響範囲が大きいため、十分なテストカバレッジを確保した上で段階的に実施すること。
