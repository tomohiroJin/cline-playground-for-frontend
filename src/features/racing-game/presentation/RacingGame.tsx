// 自由対戦（ソロ・2人・CPU）の画面とゲームループ。キャンペーンへの切り替えも行う

import React, { useEffect, useRef, useState } from 'react';
import { saveScore, getHighScore } from '../../../shared/storage/score-storage';
import {
  PageContainer,
  GameContainer,
  Title,
  SubTitle,
  CanvasContainer,
  Canvas,
  Overlay,
  ResultTitle,
  ActionButton,
  Button,
} from './RacingGamePage.styles';

import type { DeckState } from '../domain/card/types';
import type { HighlightEvent, HighlightType } from '../domain/highlight/types';
import type { Particle, Spark, Confetti } from '../domain/effect/types';
import type { HighlightTrackerState } from '../domain/highlight/highlight';
import { GAME, RACE_TIMING } from '../domain/race/constants';
import { COURSES } from '../domain/track/course';
import { clamp, distance, formatTime, min, randomInt, safeIndex } from '../domain/shared/math-utils';
import { createPlayers } from '../domain/player/player-factory';
import { movePlayer, toMoveInput } from '../domain/player/player';
import { updateHeat, getHeatBoost } from '../domain/player/heat';
import { calculateStartLine, getTrackInfo } from '../domain/track/track';
import { getCourseEffect, getSegmentFriction, getSegmentSpeedModifier } from '../domain/track/course-effect';
import { allCheckpointsPassed, updateCheckpoints } from '../domain/race/checkpoint';
import { handleCollision } from '../domain/race/collision';
import { computeAllCardEffects, isSlipstreaming } from '../domain/card/card-effect';
import { clearActiveEffects, cpuSelectCard, createDeck, drawCards, selectCard } from '../domain/card/deck';
import { createTracker as createHighlightTracker, getSummary as getHighlightSummary } from '../domain/highlight/highlight';
import { detectDriftBonus, detectHeatBoost, detectNearMiss, detectOvertake, detectFastestLap, detectPhotoFinish } from '../domain/highlight/event-detector';
import { updateParticles, updateSparks, updateConfetti } from '../domain/effect/effect-update';
import { createGameClock } from '../application/game-clock';
import { collectPlayerInputs } from '../application/collect-player-inputs';
import { applyDraftResults, createIdleDraft, moveCursor, startDraft, updateDraftTimer } from '../application/draft-processor';
import { CANVAS, COLORS, RENDER } from '../infrastructure/renderer/constants';
import { AUDIO } from '../infrastructure/audio/constants';
import { soundEngine } from '../infrastructure/audio/sound-engine';
import { clearDraftKeys, mapDraftInput } from '../infrastructure/input/draft-keys';
import { createConfetti, createDecoration, createDriftSmoke, createParticle, createSpark } from '../infrastructure/renderer/effect-factory';
import { drawBackground, drawTrack, drawStartLine, drawCheckpoints, drawKart } from '../infrastructure/renderer/canvas-drawing';
import { drawDecos } from '../infrastructure/renderer/decoration-drawing';
import { drawDraftUI } from '../infrastructure/renderer/draft-drawing';
import { findDraftCardAt, selectDraftLayout } from '../infrastructure/renderer/draft-layout';
import { drawConfetti, drawCourseEffect, drawFireworks, drawParticles } from '../infrastructure/renderer/effect-drawing';
import { drawHUD, drawCountdown, drawCpuNotification, drawHighlightBanner } from '../infrastructure/renderer/hud-drawing';
import { OPTIONS } from './constants';
import { HIGHLIGHT_COLORS } from './highlight-display';
import { useInput } from './hooks/use-input';
import { useIdle } from './hooks/use-idle';
import { TouchControls } from './components/TouchControls';
import { VolumeControl } from './components/VolumeControl';
import { MenuPanel } from './components/MenuPanel';
import { ResultPanel } from './components/ResultPanel';
import RacingGameCampaign from './RacingGameCampaign';

export default function RacingGame() {
  const [campaignActive, setCampaignActive] = useState(false);
  const [mode, setMode] = useState('2p');
  const [course, setCourse] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [cpu, setCpu] = useState(1);
  const [laps, setLaps] = useState(3);
  const [c1, setC1] = useState(0);
  const [c2, setC2] = useState(1);

  const [state, setState] = useState('menu');
  const [, setWinner] = useState<string | null>(null);
  const [results, setResults] = useState<{
    winnerName: string;
    winnerColor: string;
    times: { p1: number; p2: number };
    fastest: number;
    lapTimes?: number[];
  } | null>(null);
  const [highlightSummary, setHighlightSummary] = useState<
    { type: HighlightType; count: number; totalScore: number }[]
  >([]);

  const [bests, setBests] = useState<Record<string, number>>({});
  const [paused, setPaused] = useState(false);
  const [vol, setVol] = useState(AUDIO.defaultVolume);
  const [muted, setMuted] = useState(false);
  const [cardsEnabled, setCardsEnabled] = useState(true);
  const cardsEnabledRef = useRef(true);
  const [gameKey, setGameKey] = useState(0);

  const gamePhaseRef = useRef<string>('menu');
  const pausedRef = useRef(false);
  const winnerRef = useRef<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { keys, touch, setTouch, onKeyDown } = useInput();
  const [demo, setDemo] = useIdle(state === 'menu', RACE_TIMING.IDLE);

  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => { cardsEnabledRef.current = cardsEnabled; }, [cardsEnabled]);

  // キャンペーンは音量を別に持つので、戻ってきたら自由対戦の音量に戻す
  useEffect(() => {
    if (!campaignActive) soundEngine.setVolume(vol);
  }, [campaignActive, vol]);

  // P/ESC キーハンドリング
  useEffect(() => {
    onKeyDown.current = (key: string) => {
      const phase = gamePhaseRef.current;
      if (key === 'p' || key === 'P') {
        if (phase === 'race' || phase === 'draft' || phase === 'countdown') {
          setPaused(prev => !prev);
        }
      } else if (key === 'Escape') {
        if (phase === 'result') {
          reset();
        } else if (pausedRef.current) {
          reset();
        } else if (phase === 'race' || phase === 'draft' || phase === 'countdown') {
          setPaused(true);
        }
      }
    };
    return () => { onKeyDown.current = null; };
  });

  // Sound Cleanup & Best Time Loading
  useEffect(() => {
    const loadBests = async () => {
      const newBests: Record<string, number> = {};
      for (let c = 0; c < COURSES.length; c++) {
        for (const l of OPTIONS.laps) {
          const key = `c${c}-l${l}`;
          const time = await getHighScore('racing', key, 'asc');
          if (time > 0) newBests[key] = time;
        }
      }
      setBests(newBests);
    };
    loadBests();
    return () => soundEngine.cleanup();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { WIDTH: width, HEIGHT: height } = CANVAS;
    canvas.width = width;
    canvas.height = height;

    const setPhase = (phase: string) => {
      gamePhaseRef.current = phase;
      setState(phase);
    };

    const cIdx = demo ? randomInt(Math.random, COURSES.length) : clamp(course, 0, COURSES.length - 1);
    const cur = COURSES[cIdx] || COURSES[0];
    if (!cur) return;
    const pts = cur.points;
    const cpCoords = cur.checkpointCoords;
    const baseSpd = safeIndex(OPTIONS.speed, speed, OPTIONS.speed[1]).value;
    const cpuCfg = safeIndex(OPTIONS.cpu, cpu, OPTIONS.cpu[1]);
    const maxLaps = laps;
    const sl = calculateStartLine(pts, GAME.TRACK_WIDTH);

    const sAngle = pts.length >= 2 ? Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) : 0;
    const col1 = COLORS.car[demo ? randomInt(Math.random, 6) : clamp(c1, 0, 5)];
    const col2 = COLORS.car[demo ? randomInt(Math.random, 6) : clamp(c2, 0, 5)];

    const isCpuRival = demo || mode === 'cpu';
    let players = createPlayers(
      mode === 'solo' && !demo ? 'solo' : isCpuRival ? 'cpu' : '2p',
      pts[0],
      sAngle,
      [col1, col2],
      ['P1', isCpuRival ? 'CPU' : 'P2'],
    );
    // デモ走行は2台とも CPU が運転する
    if (demo) players = players.map(p => ({ ...p, isCpu: true }));

    // 残り時間・ラップタイムは、ポーズ中に進まない時計で測る
    const clock = createGameClock();
    const gameNow = () => clock.now(Date.now());

    // レースとラップの時間は、カードを選んでいる間も進まない時計で測る
    const raceClock = createGameClock();
    const raceNow = () => raceClock.now(Date.now());

    const cdStart = gameNow();
    let raceStart = 0;
    let particles: Particle[] = [];
    let sparks: Spark[] = [];
    const confetti: Confetti[] = [];
    let shake = 0;
    let lapAnn: string | null = null;
    let lapAnnT = 0;
    let lastCd = 4;
    let engineOn = false;
    let isRunning = true;
    const demoStart = demo ? Date.now() : 0;

    // ドラフトカード状態
    let decks: DeckState[] = [createDeck(Math.random), createDeck(Math.random)];
    let draftSt = createIdleDraft();
    const draftedLaps = new Set<string>();
    const pendingDraftQueue: { playerIndex: number; lap: number }[] = [];

    // ハイライト状態
    let hlTracker: HighlightTrackerState = createHighlightTracker(players.length);
    const hlNotifications: (HighlightEvent & { displayTime: number; startTime: number })[] = [];
    const MAX_NOTIFICATIONS = 1;

    // CPU カード選択通知
    let cpuCardNotification: { cardName: string; cardIcon: string; startTime: number } | null = null;

    // デコレーション
    const decos: { x: number; y: number; variant: number }[] = [];
    for (let i = 0; i < RENDER.decoCount; i++) {
      let x = 0, y = 0, ok = false, att = 0;
      while (!ok && att++ < 50) {
        x = Math.random() * 860 + 20;
        y = Math.random() * 660 + 20;
        ok = getTrackInfo(x, y, pts, GAME.TRACK_WIDTH).dist > GAME.TRACK_WIDTH + 30;
      }
      if (ok) decos.push(createDecoration(x, y));
    }

    const addParts = (x: number, y: number) => {
      for (let i = 0; i < RENDER.particleCount; i++) particles.push(createParticle(x, y, i));
      particles = particles.slice(-RENDER.maxParticles);
      shake = 5;
    };

    const pushNotification = (event: HighlightEvent) => {
      if (hlNotifications.length >= MAX_NOTIFICATIONS) hlNotifications.shift();
      hlNotifications.push({ ...event, displayTime: 0, startTime: gameNow() });
    };

    /** ドラフト開始処理 */
    const beginDraft = (completedLap: number, playerIndex: number) => {
      draftedLaps.add(`${playerIndex}-${completedLap}`);
      decks = decks.map((d, i) => i === playerIndex ? drawCards(Math.random, d, 3) : d);
      draftSt = startDraft(completedLap, playerIndex, gameNow());
      soundEngine.stopEngine();
      engineOn = false;
      setPhase('draft');
    };

    /** CPUドラフト処理（UIを表示せずバックグラウンドで実行） */
    const handleCpuDraft = (completedLap: number) => {
      draftedLaps.add(`1-${completedLap}`);
      decks[1] = drawCards(Math.random, decks[1], 3);
      decks[1] = cpuSelectCard(Math.random, decks[1], cpuCfg.skill);
      const selectedCard = decks[1].history[decks[1].history.length - 1];
      if (selectedCard) {
        cpuCardNotification = { cardName: selectedCard.name, cardIcon: selectedCard.icon, startTime: Date.now() };
      }
      players = applyDraftResults(players, decks, 1);
      players = players.map((p, i) => i === 1 ? { ...p, lapStart: raceNow() } : p);
    };

    /** ドラフト確定処理 */
    const confirmDraftSelection = () => {
      if (draftSt.confirmed) return;
      const pi = draftSt.triggerPlayer;
      const hand = decks[pi].hand;
      if (hand.length === 0) return;

      const selectedCard = hand[draftSt.selectedIndex] || hand[0];
      decks[pi] = selectCard(Math.random, decks[pi], selectedCard.id);
      draftSt.confirmed = true;

      setTimeout(() => {
        players = applyDraftResults(players, decks, pi);
        players = players.map((p, i) => i === pi ? { ...p, lapStart: raceNow() } : p);
        draftSt.active = false;
        draftSt.pendingResume = false;

        if (pendingDraftQueue.length > 0) {
          const next = pendingDraftQueue.shift()!;
          beginDraft(next.lap, next.playerIndex);
        } else {
          setPhase('race');
        }
      }, 500);
    };

    /** タップしたカードに決める */
    const handleCanvasTap = (e: PointerEvent) => {
      if (pausedRef.current || gamePhaseRef.current !== 'draft' || !draftSt.active || draftSt.confirmed) return;
      const rect = canvas.getBoundingClientRect();
      const index = findDraftCardAt(
        selectDraftLayout(rect.width),
        (e.clientX - rect.left) * width / rect.width,
        (e.clientY - rect.top) * height / rect.height,
        decks[draftSt.currentPlayer].hand.length,
      );
      if (index < 0) return;
      draftSt.selectedIndex = index;
      confirmDraftSelection();
    };
    canvas.addEventListener('pointerdown', handleCanvasTap);

    const update = () => {
      clock.setPaused(pausedRef.current, Date.now());
      raceClock.setPaused(pausedRef.current || gamePhaseRef.current === 'draft', Date.now());
      if (pausedRef.current || !isRunning) return;
      if (demo && Date.now() - demoStart > RACE_TIMING.DEMO) {
        setDemo(false);
        return;
      }

      // ドラフト状態の更新
      if (gamePhaseRef.current === 'draft' && draftSt.active) {
        draftSt = updateDraftTimer(draftSt, gameNow());

        if (draftSt.timer <= 0 && !draftSt.confirmed) {
          confirmDraftSelection();
          return;
        }

        const pi = draftSt.currentPlayer;
        const hand = decks[pi].hand;

        if (!draftSt.confirmed && hand.length > 0) {
          const input = mapDraftInput(keys.current, pi, mode);
          if (input.left) {
            draftSt.selectedIndex = moveCursor(draftSt.selectedIndex, 'left', hand.length);
            clearDraftKeys(keys.current, pi, mode, 'left');
          }
          if (input.right) {
            draftSt.selectedIndex = moveCursor(draftSt.selectedIndex, 'right', hand.length);
            clearDraftKeys(keys.current, pi, mode, 'right');
          }
          if (input.confirm) {
            confirmDraftSelection();
            clearDraftKeys(keys.current, pi, mode, 'confirm');
          }
        }
        return;
      }

      // カウントダウン → レース遷移
      if (gamePhaseRef.current === 'countdown' && !demo) {
        const el = gameNow() - cdStart;
        if (el >= RACE_TIMING.COUNTDOWN && raceStart === 0) {
          raceStart = raceNow();
          setPhase('race');
          soundEngine.go();
          players = players.map(p => ({ ...p, lapStart: raceNow() }));
        }
        return; // カウントダウン中はレースロジックを実行しない
      }

      // プレイヤー入力収集
      const playerInputs = collectPlayerInputs(
        players, keys.current, touch.current, mode, demo, cpuCfg.skill, pts
      );

      players = players.map((p, i) => ({
        ...p,
        angle: p.angle + playerInputs[i].turnRate,
      }));

      let finished = false;
      const draftTriggers: { playerIndex: number; lap: number }[] = [];
      const raceTime = raceStart > 0 ? raceNow() - raceStart : 0;

      if (gamePhaseRef.current === 'race' || demo) {
        if (!demo && !engineOn) {
          soundEngine.startEngine();
          engineOn = true;
        }
        if (!demo) {
          const avgSpeed = players.length >= 2
            ? (players[0].speed + players[1].speed) / 2
            : players[0].speed;
          soundEngine.updateEngine(avgSpeed);
        }

        const courseEffect = getCourseEffect(cur.deco);

        players = players.map((p, i) => {
          const trackInfo = getTrackInfo(p.x, p.y, pts, GAME.TRACK_WIDTH);
          const friction = getSegmentFriction(
            courseEffect, trackInfo.seg, pts.length, trackInfo.dist, GAME.TRACK_WIDTH
          );
          const spdMod = getSegmentSpeedModifier(courseEffect, trackInfo.seg, pts.length);

          // カード効果一括計算
          const rival = players.length >= 2 ? players[1 - i] : undefined;
          const ce = computeAllCardEffects(p.activeCards, {
            elapsedSec: p.cardElapsed,
            slipstreaming: rival !== undefined && isSlipstreaming(p, rival),
          });
          const effectiveBaseSpd = (baseSpd * friction + spdMod) * ce.speedMul;

          const input = playerInputs[i];
          // eslint-disable-next-line prefer-const
          let { player: np, trackInfo: info, wallHit: hit, wallStage } = movePlayer(
            p, effectiveBaseSpd, pts, GAME.TRACK_WIDTH,
            toMoveInput(input.handbrake, input.rot, ce)
          );

          if (hit) {
            if (!demo) soundEngine.wallStaged(wallStage);
            addParts(np.x, np.y);
            shake = wallStage === 1 ? 1 : wallStage === 2 ? 2 : 4;
          }

          // ドリフトスモーク
          if (np.drift.active) {
            for (let s = 0; s < 2; s++) {
              particles.push(createDriftSmoke(np.x, np.y, np.angle));
            }
            particles = particles.slice(-RENDER.maxParticles);
          }

          // HEAT 計算
          const otherPlayer = players.length >= 2 ? players[1 - i] : undefined;
          const carDist = otherPlayer ? distance(np.x, np.y, otherPlayer.x, otherPlayer.y) : Infinity;
          const newHeat = updateHeat(np.heat, info.dist, carDist, 1 / 60, ce.heatGainMul, GAME.TRACK_WIDTH, GAME.COLLISION_DIST);

          const heatBoost = getHeatBoost(newHeat);
          if (heatBoost > 0) {
            np = { ...np, speed: Math.min(1, np.speed + heatBoost * 0.1) };
          }
          np = { ...np, heat: newHeat };

          // ハイライト検出
          if (!demo) {
            const driftResult = detectDriftBonus(hlTracker, np.drift, i, np.lap, raceTime);
            hlTracker = driftResult.tracker;
            if (driftResult.event) pushNotification(driftResult.event);

            const heatResult = detectHeatBoost(hlTracker, np.heat, i, np.lap, raceTime);
            hlTracker = heatResult.tracker;
            if (heatResult.event) pushNotification(heatResult.event);

            const nearResult = detectNearMiss(
              hlTracker, info.dist, GAME.TRACK_WIDTH, 1 / 60, i, np.lap, raceTime
            );
            hlTracker = nearResult.tracker;
            if (nearResult.event) pushNotification(nearResult.event);
          }

          // チェックポイント判定
          const cpResult = updateCheckpoints(np, cpCoords, GAME.CHECKPOINT_RADIUS);
          np = cpResult.player;
          if (cpResult.newCheckpointPassed && !p.isCpu && !demo) soundEngine.checkpoint();

          // 周回・進行度
          if (info.seg !== p.lastSeg) {
            if (
              info.seg === 0 &&
              p.lastSeg > pts.length - 5 &&
              allCheckpointsPassed(p.checkpointFlags, cpCoords.length)
            ) {
              if (!demo && !p.isCpu) {
                soundEngine.lap();
                lapAnn = 'LAP ' + (p.lap + 1);
                lapAnnT = gameNow();
              }
              const lapTime = p.lapStart > 0 ? raceNow() - p.lapStart : 0;
              np.lap++;
              np.checkpointFlags = 0;
              np.lapTimes.push(lapTime);
              np.lapStart = raceNow();

              if (!demo) {
                const flResult = detectFastestLap(hlTracker, lapTime, i, np.lap - 1, raceTime);
                hlTracker = flResult.tracker;
                if (flResult.event) pushNotification(flResult.event);
              }

              decks[i] = clearActiveEffects(decks[i]);
              np = { ...np, activeCards: [], shieldCount: 0 };

              if (np.lap > maxLaps) {
                if (!demo && !winnerRef.current) {
                  winnerRef.current = p.name;
                  setWinner(p.name);
                  finished = true;
                  soundEngine.stopEngine();
                  soundEngine.finish();
                }
                return np;
              }

              if (!demo && np.lap <= maxLaps && maxLaps > 1 && cardsEnabledRef.current && mode !== 'solo' && !draftedLaps.has(`${i}-${np.lap - 1}`)) {
                draftTriggers.push({ playerIndex: i, lap: np.lap - 1 });
              }

              if (np.lap === maxLaps && !demo && !p.isCpu) soundEngine.finalLap();
            }
            np.lastSeg = info.seg;
          }
          np.progress = (np.lap - 1) * pts.length + info.seg;
          return np;
        });

        // 逆転検出
        if (!demo && players.length >= 2) {
          const positions = players.map(p => p.progress);
          for (let i = 0; i < 2; i++) {
            const otResult = detectOvertake(hlTracker, positions, i, players[i].lap, raceTime);
            hlTracker = otResult.tracker;
            if (otResult.event) pushNotification(otResult.event);
          }
        }

        // 衝突判定
        if ((gamePhaseRef.current === 'race' || demo) && players.length >= 2) {
          const col = handleCollision(players[0], players[1], GAME.COLLISION_DIST);
          if (col) {
            if (!demo) soundEngine.collision();
            players[0] = col.player1;
            players[1] = col.player2;
            sparks.push(
              createSpark(col.contactPoint.x, col.contactPoint.y, Math.atan2(players[1].y - players[0].y, players[1].x - players[0].x), '#fff')
            );
            addParts(col.contactPoint.x, col.contactPoint.y);
          }
        }
      }

      // エフェクト更新
      particles = updateParticles(particles);
      sparks = updateSparks(sparks);
      updateConfetti(confetti, height);

      // 通知の表示時間更新
      const now = gameNow();
      for (let n = hlNotifications.length - 1; n >= 0; n--) {
        hlNotifications[n].displayTime = now - hlNotifications[n].startTime;
        if (hlNotifications[n].displayTime > 1200) {
          hlNotifications.splice(n, 1);
        }
      }

      // ドラフト遷移
      if (draftTriggers.length > 0 && !finished) {
        for (const trigger of draftTriggers) {
          if (players[trigger.playerIndex].isCpu) {
            handleCpuDraft(trigger.lap);
          } else {
            pendingDraftQueue.push(trigger);
          }
        }
        if (pendingDraftQueue.length > 0) {
          const next = pendingDraftQueue.shift()!;
          beginDraft(next.lap, next.playerIndex);
          return;
        }
      }

      if (finished && !demo) {
        setPhase('result');
        const winName = players.find(p => p.lap > maxLaps)?.name || 'Unknown';
        const p1Time = players[0].lapTimes.reduce((a, b) => a + b, 0);
        const p2Time = players.length >= 2 ? players[1].lapTimes.reduce((a, b) => a + b, 0) : 0;

        if (players.length >= 2 && players[0].lapTimes.length > 0 && players[1].lapTimes.length > 0) {
          const pfResult = detectPhotoFinish(hlTracker, [p1Time, p2Time], maxLaps, raceTime);
          hlTracker = pfResult.tracker;
          if (pfResult.event) pushNotification(pfResult.event);
        }

        setHighlightSummary(getHighlightSummary(hlTracker));

        const allLapTimes = players.length >= 2
          ? [...players[0].lapTimes, ...players[1].lapTimes]
          : [...players[0].lapTimes];

        const winner = players.find(p => p.lap > maxLaps);
        setResults({
          winnerName: winName,
          winnerColor: players.find(p => p.name === winName)?.color || '#fff',
          times: { p1: p1Time, p2: p2Time },
          fastest: min(allLapTimes),
          lapTimes: winner ? [...winner.lapTimes] : [...players[0].lapTimes],
        });

        if (players[0].lap === maxLaps + 1) {
          const key = `c${course}-l${laps}`;
          saveScore('racing', p1Time, key).then(() => {
            getHighScore('racing', key, 'asc').then(t => {
              setBests(prev => ({ ...prev, [key]: t }));
            });
          });
        }

        isRunning = false;
      }
    };

    const draw = () => {
      const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      if (shake > 0) shake *= 0.9;

      ctx.save();
      ctx.translate(sx, sy);

      drawBackground(ctx, cur);
      drawDecos(ctx, decos, cur.deco);
      drawTrack(ctx, pts);

      const courseVisual = getCourseEffect(cur.deco).visualEffect;
      if (courseVisual !== 'none') drawCourseEffect(ctx, courseVisual, Date.now());
      drawStartLine(ctx, sl);
      drawCheckpoints(ctx, cpCoords);
      drawParticles(ctx, particles, sparks);

      players.slice().sort((a, b) => a.y - b.y).forEach(p => drawKart(ctx, p));

      // カウントダウン
      if (gamePhaseRef.current === 'countdown' && !demo) {
        const el = gameNow() - cdStart;
        const count = Math.ceil((RACE_TIMING.COUNTDOWN - el) / 1000);
        if (count !== lastCd && count > 0 && count <= 3) {
          soundEngine.countdown();
          lastCd = count;
        }
        drawCountdown(ctx, el, width, height);
        // 状態遷移は update() 側で処理
      }

      // GO! 表示
      if ((gamePhaseRef.current === 'race' || demo) && raceStart !== 0 && raceNow() - raceStart < 1000) {
        ctx.fillStyle = '#ffeb3b';
        ctx.font = 'bold 100px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('GO!', width / 2, height / 2);
      }

      // ドラフトUI
      const draftLayout = selectDraftLayout(canvas.getBoundingClientRect().width);
      if (gamePhaseRef.current === 'draft' && draftSt.active) {
        const pi = draftSt.currentPlayer;
        const hand = decks[pi].hand;
        const animProgress = Math.min(1, (gameNow() - draftSt.animStart) / 800);
        drawDraftUI(ctx, hand, draftSt.selectedIndex, draftSt.timer, 15, players[pi].name, draftSt.completedLap, draftSt.confirmed, animProgress, draftLayout);
      }

      if (gamePhaseRef.current === 'result') {
        drawConfetti(ctx, confetti);
        drawFireworks(ctx, Date.now());
      }

      // カードを縦に積む配置は画面を全部使うので、選んでいる間は HUD と通知を重ねない
      const hudHidden = gamePhaseRef.current === 'draft' && draftLayout.direction === 'rows';

      // HUD
      if (!hudHidden && (gamePhaseRef.current === 'race' || gamePhaseRef.current === 'draft' || demo)) {
        drawHUD(ctx, players, cur.name, maxLaps, raceStart, raceNow());

        if (lapAnn && gameNow() - lapAnnT < RACE_TIMING.LAP_ANNOUNCE) {
          ctx.fillStyle = '#ffeb3b';
          ctx.font = 'bold 60px Arial';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(lapAnn, width / 2, 200);
        }
      }

      // ハイライト通知バナー
      if (!hudHidden && (gamePhaseRef.current === 'race' || gamePhaseRef.current === 'draft')) {
        hlNotifications.forEach((notif, index) => {
          drawHighlightBanner(ctx, notif, HIGHLIGHT_COLORS, index);
        });
      }

      // CPU カード選択通知バナー
      if (cpuCardNotification && !hudHidden) {
        if (!drawCpuNotification(ctx, cpuCardNotification, width, height)) {
          cpuCardNotification = null;
        }
      }

      ctx.restore();
    };

    const loop = () => {
      update();
      draw();
      if (isRunning) requestAnimationFrame(loop);
    };

    if (state === 'result') {
      for (let i = 0; i < RENDER.confettiCount; i++) confetti.push(createConfetti());
    }

    try {
      loop();
    } catch (e) {
      console.error('Game Loop Error:', e);
    }
    return () => {
      isRunning = false;
      canvas.removeEventListener('pointerdown', handleCanvasTap);
      soundEngine.stopEngine();
      soundEngine.cleanup();
    };
    // campaignActive: キャンペーンから戻ると Canvas が再マウントされるため、
    // この effect を再実行して新ノードに内部解像度を設定しゲームループを張り直す
    // （これが無いと canvas.width が既定 300 のまま小さい枠で固定される）。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, course, speed, cpu, laps, c1, c2, gameKey, demo, campaignActive]);

  const reset = () => {
    gamePhaseRef.current = 'menu';
    winnerRef.current = null;
    setState('menu');
    setWinner(null);
    setResults(null);
    setHighlightSummary([]);
    setPaused(false);
    setGameKey(prev => prev + 1);
  };

  const startGame = () => {
    gamePhaseRef.current = 'countdown';
    winnerRef.current = null;
    setState('countdown');
    setGameKey(prev => prev + 1);
    setDemo(false);
  };

  const bestTimeStr = bests[`c${course}-l${laps}`]
    ? formatTime(bests[`c${course}-l${laps}`])
    : '--:--.-';

  if (campaignActive) {
    return <RacingGameCampaign onExit={() => setCampaignActive(false)} />;
  }

  return (
    <PageContainer>
      <GameContainer>
        <div style={{ textAlign: 'center' }}>
          <Title>Racing Game</Title>
          <SubTitle>{COURSES[clamp(course, 0, COURSES.length - 1)]?.name || ''}</SubTitle>
          <div style={{ color: '#fbbf24', fontSize: '1rem', marginTop: '0.5rem' }}>
            Best: {bestTimeStr}
          </div>
        </div>

        <CanvasContainer>
          <Canvas ref={canvasRef} role="img" aria-label="レーシングゲーム画面" tabIndex={0} />

          {state === 'menu' && (
            <MenuPanel
              mode={mode} setMode={setMode}
              course={course} setCourse={setCourse}
              speed={speed} setSpeed={setSpeed}
              cpu={cpu} setCpu={setCpu}
              laps={laps} setLaps={setLaps}
              c1={c1} setC1={setC1}
              c2={c2} setC2={setC2}
              cardsEnabled={cardsEnabled} setCardsEnabled={setCardsEnabled}
              onStart={startGame}
              onStartCampaign={() => setCampaignActive(true)}
            />
          )}

          {state === 'result' && results && (
            <ResultPanel
              mode={mode}
              results={results}
              highlightSummary={highlightSummary}
              bestTime={bestTimeStr}
              onReset={reset}
            />
          )}

          {paused && (
            <Overlay>
              <ResultTitle>PAUSED</ResultTitle>
              <ActionButton onClick={() => setPaused(false)}>Resume</ActionButton>
              <Button onClick={reset} style={{ marginTop: '1rem' }}>
                Exit
              </Button>
              <p style={{ color: '#9ca3af', fontSize: '0.7rem', marginTop: '0.5rem' }}>
                P: 再開 / ESC: メニューへ戻る
              </p>
            </Overlay>
          )}
        </CanvasContainer>

        <TouchControls setTouch={setTouch} />

        <div style={{ marginTop: '1rem', textAlign: 'center' }}>
          <VolumeControl vol={vol} setVol={setVol} muted={muted} setMuted={setMuted} />
          <p style={{ color: '#9ca3af', fontSize: '0.75rem', marginTop: '0.5rem' }}>
            {mode === '2p' ? 'P1:A/D P2:←/→' : 'A/D または ←/→'} ドリフト:{mode === '2p' ? 'Shift' : 'Space'}+左右 P:ポーズ ESC:終了
          </p>
        </div>
      </GameContainer>
    </PageContainer>
  );
}
