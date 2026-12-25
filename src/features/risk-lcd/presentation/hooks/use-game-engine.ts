import { useState, useCallback, useRef, useEffect } from 'react';
import type {
  GameState,
  ArtKey,
  EmoKey,
  InputAction,
  ModDef,
} from '../../domain/types';
import { LANES, ROWS } from '../../domain/game-config';
import { MENUS } from '../ui-config';
import { createSegments, createSegTexts } from './segment-helpers';
import { rand } from '../../infrastructure/random';
import { calcEffBf, visLabel } from '../../domain/scoring';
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
  | 'shield'
  | 'shieldWarn'
  | 'ghostPlayer';

// ── アナウンス表示データ ──
export interface AnnounceInfo {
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
  beatAnimating: boolean;
  flash: boolean;
  shaking: boolean;
  popText: { lane: number; text: string; id: number } | null;
  laneArt: ArtKey[];
  emoKey: EmoKey;
  /** チュートリアルの現在ステップ */
  tutorialStep?: number;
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
    beatAnimating: false,
    flash: false,
    shaking: false,
    popText: null,
    laneArt: ['ghost', 'idle', 'ghost'],
    emoKey: 'idle',
    tutorialStep: 0,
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

  // タイマー管理
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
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
  const addTimer = useCallback((fn: () => void, ms: number) => {
    const t = setTimeout(fn, ms);
    timersRef.current.push(t);
    return t;
  }, []);

  // 全タイマークリア
  const clearTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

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
    const shelters = g?.st.sf ?? [];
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

  // アート状態の解決（ref と store のみ参照するため参照安定）
  const resolveArtKey = useCallback((lane: number): ArtKey => {
    const g = gRef.current;
    if (!g || lane !== g.lane) return 'ghost';
    if (!g.alive) return 'dead';
    if (g.shields > 0 && store.hasUnlock('ui_art')) return 'shield';
    if (g.comboCount >= 4 && store.hasUnlock('ui_art')) return 'combo';
    if (g.artState === 'danger') return 'danger';
    if (g.artState === 'walk') return 'walk';
    if (g.artState === 'safe') return 'safe';
    return 'idle';
  }, [store]);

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
    announce: () => {},
  });

  // ── フェーズフック ──
  const { endGame, goTitle } = useResultPhase(ctx, store, audio);
  const { showPerks, selectPerk } = usePerkPhase(ctx, store, audio, callbacksRef);
  const { startGame, movePlayer, announce } = useRunningPhase(
    ctx, store, audio, callbacksRef, ghostPlayerRef,
  );
  const { dispatchStyle, dispatchShop, dispatchHelp } = useShopPhase(
    ctx, store, audio, goTitle,
  );

  // フェーズ間コールバックの設定
  callbacksRef.current = { endGame, showPerks, announce };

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
        case 'TU': dispatchTutorial(action, r); break;
        case 'R': dispatchResult(action); break;
        default: break;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // タイトル画面の入力処理
  function dispatchTitle(action: InputAction, r: RenderState) {
    if (action === 'up') {
      patch({ menuIndex: Math.max(0, r.menuIndex - 1) });
      audio.mv();
    } else if (action === 'down') {
      patch({ menuIndex: Math.min(MENUS.length - 1, r.menuIndex + 1) });
      audio.mv();
    } else if (action === 'act') {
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
          patch({ screen: 'TU', tutorialStep: 0 });
        } else {
          rngRef.current = defaultRng;
          startGame('normal');
        }
        break;
      }
      case 1: patch({ screen: 'D' }); break;
      case 2: rngRef.current = defaultRng; startGame('practice'); break;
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
    if (action === 'act') {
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
      if (!g) return { mult: 1, restricted: false, shelter: false, forecast: '' };
      const restricted = g.st.rs.includes(lane);
      const shelter = g.st.sf.includes(lane);
      const mult = g.st.mu[lane];
      const bf = calcEffBf(
        g.curBf0,
        lane,
        g.bfAdj,
        g.bfAdjLane,
        g.bfAdjExtra,
        0,
      );
      const vis = ROWS - bf;
      return {
        mult,
        restricted,
        shelter,
        forecast: visLabel(vis),
      };
    },
    [],
  );

  // 項目を直接クリック/タップした際に「選択 + 実行」を一括で行う
  const selectAndAct = useCallback((index: number) => {
    const r = rsRef.current;
    const g = gRef.current;
    let key: 'menuIndex' | 'listIndex' | 'perkIndex';
    if (r.screen === 'G' && g?.phase === 'perks') {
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
    loadShareData,
  };
}
