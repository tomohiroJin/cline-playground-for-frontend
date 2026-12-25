// 自由対戦（ソロ・2人・CPU）の画面。レースの中身は free-race/ にあり、ここは毎フレームの呼び出しと
// メニュー・結果・ポーズの表示、キャンペーンへの切り替えを行う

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

import { createFrameStepper } from '../application/frame-stepper';
import { RACE_TIMING } from '../domain/race/constants';
import { COURSES } from '../domain/track/course';
import { clamp, formatTime } from '../domain/shared/math-utils';
import { AUDIO } from '../infrastructure/audio/constants';
import { soundEngine } from '../infrastructure/audio/sound-engine';
import { CANVAS, RENDER } from '../infrastructure/renderer/constants';
import { createConfetti } from '../infrastructure/renderer/effect-factory';
import { OPTIONS } from './constants';
import { tapDraftCard } from './free-race/race-draft';
import { drawRace } from './free-race/race-draw';
import { createRaceSession, type HighlightSummary, type RaceControls, type RaceResults } from './free-race/race-session';
import { updateRace } from './free-race/race-update';
import { useInput } from './hooks/use-input';
import { useIdle } from './hooks/use-idle';
import { TouchControls } from './components/TouchControls';
import { VolumeControl } from './components/VolumeControl';
import { MenuPanel } from './components/MenuPanel';
import { ResultPanel } from './components/ResultPanel';
import RacingGameCampaign from './RacingGameCampaign';

/** 走っている（または走り出す前の）フェーズ */
const PLAYING_PHASES = ['countdown', 'race', 'draft'];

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
  const [results, setResults] = useState<RaceResults | null>(null);
  const [highlightSummary, setHighlightSummary] = useState<HighlightSummary>([]);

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
  const { keys, touch, setTouch, onKeyDown } = useInput(
    () => PLAYING_PHASES.includes(gamePhaseRef.current) && !pausedRef.current,
  );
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

    canvas.width = CANVAS.WIDTH;
    canvas.height = CANVAS.HEIGHT;

    const session = createRaceSession({ mode, demo, course, speed, cpu, laps, colors: [c1, c2] });
    const controls: RaceControls = {
      phase: gamePhaseRef,
      paused: pausedRef,
      winner: winnerRef,
      cardsEnabled: cardsEnabledRef,
      keys,
      touch,
      setPhase: (phase) => {
        gamePhaseRef.current = phase;
        setState(phase);
      },
      onDemoEnd: () => setDemo(false),
      onFinish: (raceResults, highlights, p1Time) => {
        setHighlightSummary(highlights);
        setResults(raceResults);
        if (p1Time === null) return;
        const key = `c${course}-l${laps}`;
        saveScore('racing', p1Time, key).then(() => {
          getHighScore('racing', key, 'asc').then(t => {
            setBests(prev => ({ ...prev, [key]: t }));
          });
        });
      },
    };

    const handleCanvasTap = (e: PointerEvent) => tapDraftCard(session, controls, canvas, e);
    canvas.addEventListener('pointerdown', handleCanvasTap);

    const runFrame = (steps: number) => {
      for (let i = 0; i < steps; i++) updateRace(session, controls);
      // 進めなかった時は、前と同じ絵になるので描かない
      if (steps > 0) drawRace(ctx, session, gamePhaseRef.current, canvas.getBoundingClientRect().width);
      if (session.isRunning) requestAnimationFrame(loop);
    };
    const stepper = createFrameStepper();
    const loop = (now: number) => {
      const { steps, skippedMs } = stepper.advance(now);
      session.skipTime(skippedMs);
      runFrame(steps);
    };

    if (state === 'result') {
      for (let i = 0; i < RENDER.confettiCount; i++) session.confetti.push(createConfetti());
    }

    try {
      runFrame(1);
    } catch (e) {
      console.error('Game Loop Error:', e);
    }
    return () => {
      session.isRunning = false;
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

        <TouchControls
          setTouch={setTouch}
          onPause={PLAYING_PHASES.includes(state) && !paused ? () => setPaused(true) : undefined}
        />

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
