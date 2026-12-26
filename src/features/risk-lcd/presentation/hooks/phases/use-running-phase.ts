import { useCallback, type MutableRefObject } from 'react';
import type {
  LaneIndex,
  RuntimeStageConfig,
  ArtKey,
} from '../../../domain/types';
import {
  ROWS,
  LANES,
  LANE_LABELS,
  COMBO_THRESHOLD,
  NEAR_MISS_THRESHOLD,
} from '../../../domain/game-config';
import {
  STAGE_CLEAR_MS,
  ANNOUNCE_MOD_DELAY_MS,
  ANNOUNCE_WITH_MOD_MS,
  ANNOUNCE_BASE_MS,
  BEAT_ANIMATION_MARGIN_MS,
  RESOLVE_PAUSE_RATIO,
  RESOLVE_DELAY_OFFSET,
} from '../../ui-config';
import { applyHitStateUpdate, applyDodgeStateUpdate, refillStageShields } from '../../../domain/resolve-helpers';
import { calcCycleTiming, isFakeRevealed, pickFakeSign, type FakeSign } from '../../../domain/cycle-helpers';
import { renderCascadeFrame, renderFinalFrame } from '../cascade-renderer';
import { renderHitEffect, renderDodgeEffect, type RenderEffectContext } from '../render-effects';
import type { RenderState } from '../use-game-engine';
import { createGameState } from './create-game-state';
import { calcEffBf, computeStageBonus, buildSummary } from '../../../domain/scoring';
import { judgeCycle } from '../../../domain/judgment';
import { placeObstacles } from '../../../domain/obstacle';
import { isStageCleared, createStageConfig, extraLevel } from '../../../domain/stage-progress';
import { rngFor, rollStageModifier, modifierPurpose } from '../../../domain/daily-rng';
import { getDailyId } from '../../../domain/seeded-random';
import type { AnnounceInfo } from '../use-game-engine';
import type { useStore } from '../use-store';
import type { useAudio } from '../use-audio';
import type { PhaseContext, PhaseCallbacks } from './types';

type StoreApi = ReturnType<typeof useStore>;
type AudioApi = ReturnType<typeof useAudio>;

/** ステージクリア時の予告テキストを組み立てる */
function formatClearForecast(bonus: number, maxCombo: number, nearMiss: number): string {
  let text = '+' + bonus;
  if (maxCombo >= COMBO_THRESHOLD) text += ' COMBO!';
  if (nearMiss >= NEAR_MISS_THRESHOLD) text += ' NEAR×' + nearMiss;
  return text;
}

// ゲームモード
export type GameMode = 'normal' | 'daily' | 'practice';

// ランニングフェーズ：ゲームサイクル・被弾判定・アナウンス・移動・開始
export function useRunningPhase(
  ctx: PhaseContext,
  store: StoreApi,
  audio: AudioApi,
  callbacksRef: MutableRefObject<PhaseCallbacks>,
  ghostPlayerRef: MutableRefObject<import('../../../infrastructure/ghost').GhostPlayer | null>,
) {
  const {
    gRef,
    rng: rngRef,
    addTimer,
    patch,
    syncGame,
    updArt,
    setArtTemp,
    showPop,
    clearSegs,
    laneMultiplier,
    resolveArtKey,
    resolveEmoKey,
  } = ctx;

  // 障害配置（domain/obstacle.ts の純粋関数に委譲）
  const pickObs = useCallback(
    (cfg: RuntimeStageConfig): number[] => {
      const g = gRef.current!;
      return placeObstacles({
        rng: rngRef.current,
        stageConfig: cfg,
        stage: g.stage,
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // ステージ継続 / クリア判定（domain/stage-progress.ts の純粋関数を使用）
  const cont = useCallback(
    (cfg: RuntimeStageConfig) => {
      const g = gRef.current;
      if (!g?.alive) return;
      if (isStageCleared(g.cycle, cfg)) {
        // ステージクリア
        audio.clr();
        const bn = computeStageBonus(
          g.stage,
          g.st.cb,
          g.scoreMult,
          g.maxCombo,
          g.nearMiss,
        );
        g.score += bn;
        syncGame();

        // クリア演出
        const annInfo: AnnounceInfo = {
          kind: 'clear',
          title: 'CLEAR!',
          stage: g.stage,
          cycles: cfg.cy,
          mod: null,
          forecast: formatClearForecast(bn, g.maxCombo, g.nearMiss),
          buildSummary: '',
        };
        patch({ announce: annInfo });
        g.nearMiss = 0;

        addTimer(() => {
          patch({ announce: null });
          if (g.stage === g.maxStg) g.cleared = true;
          if (g.stage === g.maxStg && g.practiceMode) {
            callbacksRef.current.endGame(true);
          } else if (g.stage === g.maxStg) {
            callbacksRef.current.showClear();
          } else {
            callbacksRef.current.showPerks();
          }
        }, STAGE_CLEAR_MS);
      } else {
        nextCycle();
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // 描画エフェクト用コンテキスト（resolve / cont の副作用を外部モジュールに委譲）
  // ref 経由で最新のコールバックを参照するため、ラッパー関数で間接参照する
  const effectCtx: RenderEffectContext = {
    gRef,
    patch: (partial: Partial<RenderState>) => patch(partial),
    syncGame,
    updArt,
    setArtTemp,
    showPop,
    clearSegs,
    addTimer,
    laneMultiplier,
    audio,
    cont: (cfg) => cont(cfg),
    endGame: (cleared) => callbacksRef.current.endGame(cleared),
  };

  // 解決：被弾/生存判定（domain/judgment.ts の純粋関数に委譲）
  const resolve = useCallback(
    (obs: number[], cfg: RuntimeStageConfig, pause: number) => {
      const g = gRef.current;
      if (!g?.alive) return;

      // ゴースト記録
      g.ghostLog.push(g.lane);

      // ゴースト再生：いま終わったサイクルでの位置を出す。先の位置を出すと、避ける先の答えになってしまう
      const ghost = ghostPlayerRef.current;
      if (ghost && g.dailyMode) {
        const tick = g.total - 1;
        patch({ ghostLane: tick < ghost.length ? ghost.getPosition(tick) : undefined });
      }

      // 1. ドメインロジック（純粋関数呼び出し）
      const judgment = judgeCycle({
        playerLane: g.lane,
        obstacles: obs,
        shields: g.shields,
        shelterLanes: g.st.sf,
        restrictedLanes: g.st.rs,
        laneMultiplier: laneMultiplier(g.lane),
        topMultiplier: Math.max(...g.st.mu),
        comboCount: g.comboCount,
        comboBonus: g.comboBonus,
        scoreMult: g.scoreMult,
        stageScoreMod: cfg._scoreMod || 1,
        baseBonus: g.baseBonus,
        frozen: g.frozen,
        revive: g.revive,
        maxCombo: g.maxCombo,
      });

      // 2. 被弾処理
      if (judgment.hit) {
        const outcome = applyHitStateUpdate(g, judgment);
        renderHitEffect({ ctx: effectCtx, game: g, outcome, cfg, pause });
        return;
      }

      // 3. 回避処理
      applyDodgeStateUpdate(g, judgment, obs);
      renderDodgeEffect({ ctx: effectCtx, game: g, judgment, obstacles: obs, cfg, pause });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // カスケードアニメーションの1行を処理
  const processCascadeRow = useCallback(
    (row: number, obs: number[], fake: FakeSign | null, fog: number) => {
      const g2 = gRef.current;
      if (!g2?.alive) return;

      const calcBf = (l: number) =>
        calcEffBf(g2.curBf0, l, g2.bfAdj, g2.bfAdjLane, g2.bfAdjExtra, fog);

      const { segs, texts, dangerLanes } = renderCascadeFrame({
        row, obstacles: obs, fake, calcBf, shelterLanes: g2.st.sf,
      });

      // サウンド
      if (row < 4) audio.tick();
      else audio.fall(row);

      // 歩行アニメーション
      if (row % 2 === 0) {
        g2.artState = g2.walkFrame % 2 === 0 ? 'walk' : 'idle';
        g2.walkFrame++;
      }
      const hidden = fake?.lane === g2.lane && !isFakeRevealed(row, calcBf(g2.lane));
      if (row >= ROWS - 3 && obs.includes(g2.lane) && !g2.st.sf.includes(g2.lane) && !hidden) {
        g2.artState = 'danger';
      }

      patch({
        segments: segs,
        segTexts: texts,
        laneArt: LANES.map((l) => {
          if (dangerLanes.includes(l) && l !== g2.lane) return 'danger' as ArtKey;
          return resolveArtKey(l);
        }) as ArtKey[],
        emoKey: resolveEmoKey(g2),
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // ファイナルフレーム（判定直前）を表示
  const showFinalFrame = useCallback(
    (obs: number[]) => {
      const g2 = gRef.current;
      if (!g2?.alive) return;

      const { segs, texts } = renderFinalFrame({
        obstacles: obs, shelterLanes: g2.st.sf, restrictedLanes: g2.st.rs,
      });

      audio.wr();
      g2.phase = 'judge';
      g2.artState =
        obs.includes(g2.lane) && !g2.st.sf.includes(g2.lane) ? 'danger' : 'idle';

      patch({
        segments: segs,
        segTexts: texts,
        laneArt: LANES.map((l) => resolveArtKey(l)) as ArtKey[],
        emoKey: resolveEmoKey(g2),
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // サイクル進行
  const nextCycle = useCallback(() => {
    const g = gRef.current;
    if (!g?.alive) return;
    const cfg = g.curStgCfg!;
    const rng = rngRef.current;
    g.cycle++;
    g.total++;

    const obs = pickObs(cfg);
    g.curObs = obs;
    g.phase = 'warn';
    g.artState = 'idle';
    g.walkFrame = 0;
    syncGame();
    updArt();

    const { step } = calcCycleTiming({ cfg, wm: g.st.wm || 0, speedMod: g.speedMod, slowMod: g.slowMod, cycle: g.cycle });
    const fake = pickFakeSign(cfg, obs, rng);
    const fog = cfg._fogShift || 0;

    // ビートアニメーション
    patch({ beatAnimating: true });
    addTimer(() => patch({ beatAnimating: false }), step * ROWS + BEAT_ANIMATION_MARGIN_MS);

    // カスケードアニメーション（各行をタイマーでスケジュール）
    for (let row = 0; row < ROWS; row++) {
      addTimer(() => processCascadeRow(row, obs, fake, fog), step * row);
    }

    // ファイナル表示
    addTimer(() => showFinalFrame(obs), step * ROWS);

    // 解決
    addTimer(() => {
      if (gRef.current?.alive) resolve(obs, cfg, step * RESOLVE_PAUSE_RATIO);
    }, step * (ROWS + RESOLVE_DELAY_OFFSET));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // アナウンス（ステージ開始）
  const announce = useCallback(() => {
    const g = gRef.current;
    if (!g) return;
    // デイリーは、それまでの選択に左右されないようステージごとに乱数を作り直す
    const rng = rngFor(g, rngRef.current, `stage:${g.stage}`);
    rngRef.current = rng;
    g.phase = 'announce';
    g.cycle = 0;
    refillStageShields(g);
    // 避難所に居続けるだけで先へ進めてしまうので、EXTRA では無くす
    if (extraLevel(g.stage, g.maxStg) > 0) g.st.sf = [];
    g.frozen = 0;
    g.comboCount = 0;
    setArtTemp('idle', 0);

    g.curBf0 = rng.shuffle(g.st.bfSet);
    // モディファイア選択
    g.stageMod = g.practiceMode ? g.practiceMod : rollStageModifier(g.stage, rngFor(g, rng, modifierPurpose(g.stage)));
    // ステージ設定生成（domain/stage-progress.ts の純粋関数を使用）
    const cfg = createStageConfig({
      stageIndex: g.stage,
      lastStage: g.maxStg,
      modifier: g.stageMod ?? undefined,
    });
    g.curStgCfg = cfg;
    syncGame();

    const forecast = g.curBf0
      .map((_, i) => {
        const v =
          ROWS -
          calcEffBf(g.curBf0, i, g.bfAdj, g.bfAdjLane, g.bfAdjExtra, 0);
        return LANE_LABELS[i] + ':' + v + '段';
      })
      .join(' / ');

    const info: AnnounceInfo = {
      kind: 'start',
      title: extraLevel(g.stage, g.maxStg) > 0 ? `EXTRA ${extraLevel(g.stage, g.maxStg)}` : `STAGE ${g.stage + 1}`,
      stage: g.stage,
      cycles: cfg.cy,
      mod: g.stageMod,
      forecast: '予告 ' + forecast,
      buildSummary: buildSummary(g),
    };
    patch({ announce: info });
    clearSegs();
    audio.ss();
    if (g.stageMod) addTimer(audio.mod, ANNOUNCE_MOD_DELAY_MS);

    addTimer(() => {
      patch({ announce: null });
      g.phase = 'idle';
      nextCycle();
    }, g.stageMod ? ANNOUNCE_WITH_MOD_MS : ANNOUNCE_BASE_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ゲーム開始
  const startGame = useCallback((mode: GameMode = 'normal') => {
    ctx.clearTimers();
    const d = store.data;
    const eq = d.eq.filter((id: string) => d.sty.includes(id));
    if (!eq.length) eq.push('standard');
    const g = createGameState(eq, store, mode, ctx.rsRef.current.practice);
    if (mode === 'daily') g.dailyId = getDailyId(new Date());
    const rng = rngFor(g, rngRef.current, 'start');
    // autoBlock の避難所設定（RNG 使用）
    if (g.st.autoBlock) {
      const av = ([0, 2] as number[]).filter(
        (l) => !g.st.sf.includes(l),
      );
      if (av.length > 0) g.st.sf.push(rng.pick(av));
    }
    gRef.current = g;
    g.curBf0 = rng.shuffle(g.st.bfSet);
    syncGame();
    patch({ screen: 'G', flash: false, shaking: false, popText: null, ghostLane: undefined });
    announce();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // プレイヤー移動
  const movePlayer = useCallback(
    (dir: -1 | 1) => {
      const g = gRef.current;
      if (
        !g?.alive ||
        g.phase === 'announce' ||
        !g.moveOk
      )
        return;
      const n = g.lane + dir;
      if (n < 0 || n > 2) return;
      if (g.st.rs.includes(n)) {
        audio.er();
        return;
      }
      g.lane = n as LaneIndex;
      g.moveOk = false;
      if (g.st.sf.includes(n)) audio.sel();
      else audio.mv();
      updArt();
      syncGame();
      addTimer(() => {
        if (gRef.current) gRef.current.moveOk = true;
      }, g.moveCd);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return { nextCycle, resolve, cont, announce, startGame, movePlayer, pickObs };
}
