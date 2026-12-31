import { useState, useCallback, useRef, useEffect } from 'react';
import type {
  GameState,
  ArtKey,
  EmoKey,
  InputAction,
  ModDef,
} from '../../domain/types';
import { LANES } from '../../domain/game-config';
import {
  CLEAR_CONTINUE,
  CLEAR_FINISH,
  MENUS,
  MENU_SOUND,
  PAUSE_QUIT,
  PAUSE_RESUME,
  PAUSE_SOUND,
  PRACTICE_BACK,
  PRACTICE_MOD,
  PRACTICE_STAGE,
  PRACTICE_START,
  RESUME_READY_MS,
  TUTORIAL_BET_STEP,
  TUTORIAL_DANGER_LANE,
  TUTORIAL_TRY_STEP,
} from '../ui-config';
import { DEFAULT_PRACTICE, cyclePracticeMod, cyclePracticeStage, type PracticeSetup } from '../../domain/practice';
import { PausableTimers } from './pausable-timers';
import { createSegments, createSegTexts } from './segment-helpers';
import { rand } from '../../infrastructure/random';
import { activeShelters, shelterUsesLeft } from '../../domain/shelter';
import { forecastSteps } from '../../domain/forecast';
import { GhostPlayer, isValidDailyGhost } from '../../infrastructure/ghost';
import { getDailyId } from '../../domain/seeded-random';
import type { ShareParams } from '../../infrastructure/share';
import type { useStore } from './use-store';
import type { useAudio } from './use-audio';
import { useRunningPhase } from './phases/use-running-phase';
import { usePerkPhase } from './phases/use-perk-phase';
import { useShopPhase } from './phases/use-shop-phase';
import { useResultPhase } from './phases/use-result-phase';
import type { PhaseContext, PhaseCallbacks } from './phases/types';
import type { RngApi } from '../../domain/rng';

// ── セグメント表示状態 ──
export type SegState =
  | 'ghost'
  | 'warn'
  | 'danger'
  | 'impact'
  | 'safe'
  | 'near'
  | 'fake'
  | 'fakeTrail'
  | 'fakeSafe'
  | 'shield'
  | 'shieldWarn'
  | 'ghostPlayer';

// ── アナウンス表示データ ──
export interface AnnounceInfo {
  kind: 'start' | 'clear';
  title: string;
  stage: number;
  cycles: number;
  mod: ModDef | null;
  forecast: string;
  buildSummary: string;
}

// ── レンダリング用の状態 ──
export interface RenderState {
  screen: import('../../domain/types').ScreenId;
  game: GameState | null;
  menuIndex: number;
  listIndex: number;
  perkIndex: number;
  announce: AnnounceInfo | null;
  segments: (SegState | null)[][];
  segTexts: string[][];
  /** ビートバーが満ちるまでの時間(ms)。サイクルの外では null */
  beatMs: number | null;
  flash: boolean;
  shaking: boolean;
  popText: { lane: number; text: string; id: number } | null;
  laneArt: ArtKey[];
  emoKey: EmoKey;
  /** 中断の状態（menu=中断メニュー、ready=再開の直前） */
  pause: 'menu' | 'ready' | null;
  pauseIndex: number;
  /** 練習モードで選んでいる内容 */
  practice: PracticeSetup;
  /** チュートリアルの現在ステップ */
  tutorialStep?: number;
  /** チュートリアルの「回避せよ」で試している位置 */
  tutorialLane: number;
  /** チュートリアルで選んだ、待つレーン（TUTORIAL_BETS の番号。選ぶ前は undefined） */
  tutorialBet?: number;
  /** ゴーストのレーン位置（ゴースト再生中のみ） */
  ghostLane?: number;
  /** 共有データ（閲覧モード用） */
  shareData?: ShareParams | null;
}

type StoreApi = ReturnType<typeof useStore>;
type AudioApi = ReturnType<typeof useAudio>;

// 初期レンダリング状態
export function initRender(): RenderState {
  const segs = createSegments([]);
  const texts = createSegTexts([]);
  return {
    screen: 'T',
    game: null,
    menuIndex: 0,
    listIndex: 0,
    perkIndex: 0,
    announce: null,
    segments: segs,
    segTexts: texts,
    beatMs: null,
    flash: false,
    shaking: false,
    popText: null,
    laneArt: ['ghost', 'idle', 'ghost'],
    emoKey: 'idle',
    pause: null,
    pauseIndex: 0,
    practice: DEFAULT_PRACTICE,
    tutorialStep: 0,
    tutorialLane: TUTORIAL_DANGER_LANE,
    ghostLane: undefined,
    shareData: null,
  };
}

// ── メインゲームエンジンフック（オーケストレーター） ──
export function useGameEngine(store: StoreApi, audio: AudioApi) {
  const [rs, setRs] = useState<RenderState>(initRender);

  // ゲーム状態（ミュータブル、高速アクセス用）
  const gRef = useRef<GameState | null>(null);
  const rsRef = useRef(rs);
  rsRef.current = rs;

  // タイマー管理（中断で止められるよう、進行と演出はすべてここへ積む）
  const [timers] = useState(() => new PausableTimers());
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const popIdRef = useRef(0);

  // RNG 管理（通常は rand ラッパー。デイリーは rngFor がステージごとにシード付きへ差し替える）
  const defaultRng: RngApi = {
    int: (n: number) => rand.int(n),
    pick: <T,>(a: readonly T[]) => rand.pick(a),
    chance: (p: number) => rand.chance(p),
    shuffle: <T,>(a: readonly T[]) => rand.shuffle(a),
    random: () => rand.random(),
  };
  const rngRef = useRef<RngApi>(defaultRng);

  // ゴーストプレイヤー管理
  const ghostPlayerRef = useRef<GhostPlayer | null>(null);

  // タイマー追加
  const addTimer = useCallback((fn: () => void, ms: number) => timers.add(fn, ms), [timers]);

  // 全タイマークリア
  const clearTimers = useCallback(() => {
    clearTimeout(resumeTimerRef.current);
    timers.clear();
  }, [timers]);

  // アンマウント時に未発火タイマーを解放（リーク・未マウントへの setState 防止）
  useEffect(() => clearTimers, [clearTimers]);

  // レンダリング状態を部分更新
  const patch = useCallback((partial: Partial<RenderState>) => {
    setRs((prev) => {
      const next = { ...prev, ...partial };
      rsRef.current = next;
      return next;
    });
  }, []);

  // ゲーム状態をレンダリングに反映
  const syncGame = useCallback(() => {
    const g = gRef.current;
    if (g) patch({ game: { ...g } });
  }, [patch]);

  // ── ヘルパー関数 ──
  const laneMultiplier = (lane: number): number =>
    gRef.current?.st.mu[lane] ?? 1;

  // セグメント状態をクリア
  const clearSegs = useCallback(() => {
    const g = gRef.current;
    const shelters = g ? activeShelters(g) : [];
    const segs = createSegments(shelters);
    const texts = createSegTexts(shelters);
    patch({
      segments: segs,
      segTexts: texts,
      shaking: false,
      laneArt: LANES.map((l) => resolveArtKey(l)) as ArtKey[],
      emoKey: resolveEmoKey(g),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patch]);

  /** 表示を変える購入品が、いまのランで効くか（デイリーは全員同じ条件なので効かない） */
  const hasAid = useCallback(
    (id: string) => !gRef.current?.dailyMode && store.hasUnlock(id),
    [store],
  );

  // アート状態の解決（ref と store のみ参照するため参照安定）
  const resolveArtKey = useCallback((lane: number): ArtKey => {
    const g = gRef.current;
    if (!g || lane !== g.lane) return 'ghost';
    if (!g.alive) return 'dead';
    if (g.shields > 0 && hasAid('ui_art')) return 'shield';
    if (g.comboCount >= 4 && hasAid('ui_art')) return 'combo';
    if (g.artState === 'danger') return 'danger';
    if (g.artState === 'walk') return 'walk';
    if (g.artState === 'safe') return 'safe';
    return 'idle';
  }, [hasAid]);

  const resolveEmoKey = useCallback((g: GameState | null): EmoKey => {
    if (!g) return 'idle';
    if (!g.alive) return 'dead';
    const art = resolveArtKey(g.lane);
    if (art === 'ghost' || art === 'idle') return 'idle';
    return art as EmoKey;
  }, [resolveArtKey]);

  // アート状態の更新とレンダリング
  const updArt = useCallback(() => {
    const g = gRef.current;
    if (!g) return;
    g.artFrame = (g.artFrame || 0) + 1;
    patch({
      laneArt: LANES.map((l) => resolveArtKey(l)) as ArtKey[],
      emoKey: resolveEmoKey(g),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patch, store]);

  // 一時的なアート状態変更
  const setArtTemp = useCallback(
    (state: ArtKey, ms: number) => {
      const g = gRef.current;
      if (!g) return;
      g.artState = state;
      updArt();
      if (ms > 0)
        addTimer(() => {
          if (gRef.current?.alive) {
            gRef.current.artState = 'idle';
            updArt();
          }
        }, ms);
    },
    [updArt, addTimer],
  );

  // ポップテキスト表示
  const showPop = useCallback(
    (lane: number, text: string) => {
      const id = ++popIdRef.current;
      patch({ popText: { lane, text, id } });
      addTimer(() => {
        setRs((prev) =>
          prev.popText?.id === id ? { ...prev, popText: null } : prev,
        );
      }, 600);
    },
    [patch, addTimer],
  );

  // ── フェーズフック共有コンテキスト ──
  const ctx: PhaseContext = {
    gRef,
    rsRef,
    rng: rngRef,
    addTimer,
    clearTimers,
    patch,
    syncGame,
    updArt,
    setArtTemp,
    showPop,
    clearSegs,
    laneMultiplier,
    resolveArtKey,
    resolveEmoKey,
  };

  // ── フェーズ間コールバック（一元管理） ──
  const callbacksRef = useRef<PhaseCallbacks>({
    endGame: () => {},
    showPerks: () => {},
    showClear: () => {},
    announce: () => {},
  });

  // ── フェーズフック ──
  const { endGame, goTitle } = useResultPhase(ctx, store, audio);
  const { showClear, showPerks, selectPerk } = usePerkPhase(ctx, store, audio, callbacksRef);
  const { startGame, movePlayer, announce } = useRunningPhase(
    ctx, store, audio, callbacksRef, ghostPlayerRef,
  );
  const { dispatchStyle, dispatchShop, dispatchHelp } = useShopPhase(
    ctx, store, audio, goTitle,
  );

  // フェーズ間コールバックの設定
  callbacksRef.current = { endGame, showPerks, showClear, announce };

  // ── 中断 ──
  const setPause = useCallback((pause: RenderState['pause']) => {
    // 続けて届く入力が古い状態を読まないよう、ref も同時に更新する
    rsRef.current = { ...rsRef.current, pause, pauseIndex: 0 };
    patch({ pause, pauseIndex: 0 });
  }, [patch]);

  const openPause = useCallback(() => {
    const g = gRef.current;
    if (rsRef.current.screen !== 'G' || !g?.alive || g.phase === 'done') return;
    clearTimeout(resumeTimerRef.current);
    timers.pause();
    setPause('menu');
  }, [timers, setPause]);

  // 盤面を見直す間を置いてから動かす
  const resume = useCallback(() => {
    setPause('ready');
    resumeTimerRef.current = setTimeout(() => {
      setPause(null);
      timers.resume();
    }, RESUME_READY_MS);
  }, [timers, setPause]);

  // 別のタブやアプリへ移ったら中断する
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) openPause();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [openPause]);

  // ── 共有データ読み込み ──
  const loadShareData = useCallback((params: ShareParams) => {
    if (isValidDailyGhost(params, getDailyId(new Date()))) {
      patch({ shareData: params, screen: 'D', menuIndex: 1 });
    } else {
      patch({ shareData: params });
    }
  }, [patch]);

  // ── 入力ディスパッチ ──
  const dispatch = useCallback(
    (action: InputAction) => {
      const r = rsRef.current;
      const g = gRef.current;
      const screen = r.screen;

      if (r.pause === 'menu') {
        dispatchPause(action, r);
        return;
      }
      if (screen === 'G' && action === 'back') {
        openPause();
        return;
      }
      if (r.pause === 'ready') return;

      // ゲーム中パーク選択画面
      if (screen === 'G' && g?.phase === 'perks') {
        const maxP = g.perkChoices?.length || 3;
        if (action === 'up') {
          patch({ perkIndex: Math.max(0, r.perkIndex - 1) });
          audio.mv();
        } else if (action === 'down') {
          patch({ perkIndex: Math.min(maxP - 1, r.perkIndex + 1) });
          audio.mv();
        } else if (action === 'act') {
          selectPerk();
        }
        return;
      }

      // 全クリア後、EXTRA へ続けるかの選択
      if (screen === 'G' && g?.phase === 'cleared') {
        if (action === 'act') {
          audio.sel();
          if (r.perkIndex === CLEAR_CONTINUE) showPerks();
          else endGame(true);
        } else {
          patch({ perkIndex: action === 'up' || action === 'left' ? CLEAR_CONTINUE : CLEAR_FINISH });
          audio.mv();
        }
        return;
      }

      // ゲーム中の左右移動
      if (screen === 'G' && (action === 'left' || action === 'right')) {
        movePlayer(action === 'left' ? -1 : 1);
        return;
      }

      // 各画面の入力処理
      switch (screen) {
        case 'T': dispatchTitle(action, r); break;
        case 'Y': dispatchStyle(action); break;
        case 'H': dispatchShop(action); break;
        case 'HP': dispatchHelp(action); break;
        case 'D': dispatchDaily(action); break;
        case 'P': dispatchPractice(action, r); break;
        case 'TU': dispatchTutorial(action, r); break;
        case 'R': dispatchResult(action); break;
        default: break;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // 中断メニューの入力処理（筐体のボタンだけでも選べるよう、左右でも項目を動かす）
  function dispatchPause(action: InputAction, r: RenderState) {
    if (action === 'back') {
      resume();
    } else if (action === 'act') {
      if (r.pauseIndex === PAUSE_SOUND) store.cycleVolume();
      audio.sel();
      if (r.pauseIndex === PAUSE_RESUME) resume();
      else if (r.pauseIndex === PAUSE_QUIT) {
        // クリア後は、ここまでの記録を残して終える
        if (gRef.current?.cleared) {
          setPause(null);
          endGame(true);
        } else {
          goTitle();
        }
      }
    } else {
      const step = action === 'up' || action === 'left' ? -1 : 1;
      patch({ pauseIndex: Math.min(Math.max(r.pauseIndex + step, 0), PAUSE_QUIT) });
      audio.mv();
    }
  }

  // 練習の設定画面の入力処理
  function dispatchPractice(action: InputAction, r: RenderState) {
    const row = r.listIndex;
    if (action === 'back') {
      goTitle();
    } else if (action === 'up' || action === 'down') {
      const next = row + (action === 'up' ? -1 : 1);
      patch({ listIndex: Math.min(Math.max(next, 0), PRACTICE_BACK) });
      audio.mv();
    } else if (row === PRACTICE_STAGE || row === PRACTICE_MOD) {
      const dir = action === 'left' ? -1 : 1;
      patch({
        practice: row === PRACTICE_STAGE
          ? cyclePracticeStage(r.practice, dir, store.data.bestSt)
          : cyclePracticeMod(r.practice, dir),
      });
      audio.mv();
    } else if (action === 'act') {
      audio.sel();
      if (row === PRACTICE_START) {
        rngRef.current = defaultRng;
        startGame('practice');
      } else {
        goTitle();
      }
    }
  }

  // タイトル画面の入力処理
  function dispatchTitle(action: InputAction, r: RenderState) {
    if (action === 'up') {
      patch({ menuIndex: Math.max(0, r.menuIndex - 1) });
      audio.mv();
    } else if (action === 'down') {
      patch({ menuIndex: Math.min(MENUS.length - 1, r.menuIndex + 1) });
      audio.mv();
    } else if (action === 'act') {
      if (r.menuIndex === MENU_SOUND) store.cycleVolume();
      audio.sel();
      handleMenuSelect(r.menuIndex);
    }
  }

  // メニュー項目の選択実行
  function handleMenuSelect(index: number) {
    switch (index) {
      case 0: {
        const sd = store.data;
        if (!sd.tutorialDone && sd.plays === 0) {
          patch({ screen: 'TU', tutorialStep: 0, tutorialLane: TUTORIAL_DANGER_LANE, tutorialBet: undefined });
        } else {
          rngRef.current = defaultRng;
          startGame('normal');
        }
        break;
      }
      case 1: patch({ screen: 'D' }); break;
      case 2: patch({ screen: 'P', listIndex: PRACTICE_START }); break;
      case 3: patch({ screen: 'Y', listIndex: 0 }); break;
      case 4: patch({ screen: 'H', listIndex: 0 }); break;
      case 5: patch({ screen: 'HP', listIndex: 0 }); break;
    }
  }

  // デイリー画面の入力処理
  function dispatchDaily(action: InputAction) {
    if (action === 'act') {
      audio.sel();
      // 共有 URL のゴーストを優先し、無ければ自己ベストを出す（共有データはタイトルへ戻ると消える）
      const { shareData } = rsRef.current;
      const ghost = isValidDailyGhost(shareData, getDailyId(new Date()))
        ? shareData?.ghost
        : store.getDailyData()?.ghost;
      ghostPlayerRef.current = ghost ? new GhostPlayer(ghost) : null;
      startGame('daily');
    } else if (action === 'back' || action === 'left') {
      goTitle();
    }
  }

  // チュートリアル画面の入力処理
  function dispatchTutorial(action: InputAction, r: RenderState) {
    const curStep = r.tutorialStep ?? 0;
    const trying = curStep === TUTORIAL_TRY_STEP;
    const betting = curStep === TUTORIAL_BET_STEP;
    if (trying && (action === 'left' || action === 'right')) {
      const next = r.tutorialLane + (action === 'left' ? -1 : 1);
      patch({ tutorialLane: Math.min(Math.max(next, 0), LANES.length - 1) });
      audio.mv();
    } else if (betting && (action === 'left' || action === 'right')) {
      patch({ tutorialBet: action === 'left' ? 0 : 1 });
      audio.mv();
    } else if (action === 'act' && (betting ? r.tutorialBet === undefined : trying && r.tutorialLane === TUTORIAL_DANGER_LANE)) {
      // 避けるまで・選ぶまで先へ進めない
      audio.er();
    } else if (action === 'act') {
      if (curStep >= 3) {
        store.markTutorialDone();
        rngRef.current = defaultRng;
        startGame('normal');
      } else {
        patch({ tutorialStep: curStep + 1 });
        audio.mv();
      }
    } else if (action === 'back' || action === 'left') {
      if (curStep > 0) {
        patch({ tutorialStep: curStep - 1 });
        audio.mv();
      } else {
        goTitle();
      }
    }
  }

  // リザルト画面の入力処理
  function dispatchResult(action: InputAction) {
    if (action === 'act' || action === 'left' || action === 'back') {
      goTitle();
    }
  }

  // ゲーム状態からレーン情報を導出
  const getLaneInfo = useCallback(
    (lane: number) => {
      const g = gRef.current;
      if (!g) return { mult: 1, shelterLeft: 0, forecast: 0 };
      const shelterLeft = shelterUsesLeft(g, lane);
      const mult = g.st.mu[lane];
      return {
        mult,
        shelterLeft,
        forecast: forecastSteps(g, lane),
      };
    },
    [],
  );

  // 項目を直接クリック/タップした際に「選択 + 実行」を一括で行う
  const selectAndAct = useCallback((index: number) => {
    const r = rsRef.current;
    const g = gRef.current;
    let key: 'menuIndex' | 'listIndex' | 'perkIndex' | 'pauseIndex';
    if (r.pause) {
      key = 'pauseIndex';
    } else if (r.screen === 'G' && (g?.phase === 'perks' || g?.phase === 'cleared')) {
      key = 'perkIndex';
    } else if (r.screen === 'T') {
      key = 'menuIndex';
    } else {
      key = 'listIndex';
    }
    // ref を即座に更新（dispatch が読む rsRef.current に反映）
    rsRef.current = { ...rsRef.current, [key]: index };
    patch({ [key]: index });
    dispatch('act');
  }, [patch, dispatch]);

  return {
    state: rs,
    dispatch,
    selectAndAct,
    getLaneInfo,
    hasAid,
    loadShareData,
    openPause,
  };
}
