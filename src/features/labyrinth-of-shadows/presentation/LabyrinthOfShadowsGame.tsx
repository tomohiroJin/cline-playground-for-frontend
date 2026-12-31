// 注: このファイルではパフォーマンス最適化のため、ref経由でゲーム状態を管理しています
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { saveScore, getHighScore } from '../../../shared/storage/score-storage';
import { CONFIG } from '../domain/config';
import { CONTENT } from '../domain/content';
import type { Difficulty, GameState } from '../domain/types';
import type { HUDData } from './hud-data';
import { gameStateFactory } from '../application/entity-factory';
import { audioService } from '../infrastructure/audio-service';
import { loadProgress, saveProgress, type Progress } from '../infrastructure/progress-storage';
import { TitleScreen } from './components/TitleScreen';
import { ResultScreen, type ResultData } from './components/ResultScreen';
import { FoundNoteCard } from './components/Journal';
import { HUD } from './components/HUD';
import { Minimap } from './components/Minimap';
import { Controls } from './components/Controls';
import type { AlertMarker } from './components/EnemyIndicators';
import { useTouchControls } from './hooks/use-touch-controls';
import { useInput } from './hooks/use-input';
import { LabyrinthScene } from './three/LabyrinthScene';
import {
  PageContainer,
  MessageOverlay,
  Overlay,
  ModalContent,
  ControlBtn,
} from './styles/game.styles';

/** 拾った手記を出しておく時間（ms） */
const NOTE_DURATION = 9000;

export default function LabyrinthOfShadowsGame() {
  const [screen, setScreen] = useState<'title' | 'story' | 'playing'>('title');
  const [storyType, setStoryType] = useState<keyof typeof CONTENT.stories>('intro');
  const [diff, setDiff] = useState<Difficulty>('NORMAL');
  const [resultData, setResultData] = useState<ResultData>({
    score: 0,
    time: 0,
  });
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<HUDData>({
    keys: 0,
    req: 3,
    escaping: false,
    time: 150,
    lives: 3,
    maxL: 3,
    hide: false,
    canHide: false,
    energy: 100,
    eNear: 0,
    score: 0,
    stamina: 100,
    highScore: 0,
    stones: 3,
    sprinting: false,
    speedCharges: 0,
    boostActive: false,
  });
  const minimapCanvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<GameState | null>(null);
  const [highScores, setHighScores] = useState<Record<string, number>>({});
  const throwRef = useRef(false);
  // 導入の物語は、開いてから最初の1回だけ見せる
  const introSeenRef = useRef(false);
  const showsTouchControls = useTouchControls();
  const [alertMarkers, setAlertMarkers] = useState<AlertMarker[]>([]);
  // 発行済みタイマーIDを保持し、アンマウント時に確実にクリアする（Task 7 指摘対応）
  const alertTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  // マーカーは3.5秒で自動消滅。アンマウント時に未消化タイマーを全クリアしてリークを防ぐ
  const onAlert = useCallback((marker: AlertMarker) => {
    setAlertMarkers(prev => [...prev, marker]);
    const timer = setTimeout(() => {
      alertTimersRef.current.delete(timer);
      setAlertMarkers(prev => prev.filter(m => m.id !== marker.id));
    }, 3500);
    alertTimersRef.current.add(timer);
  }, []);

  useEffect(
    () => () => {
      alertTimersRef.current.forEach(timer => clearTimeout(timer));
      alertTimersRef.current.clear();
    },
    []
  );

  // 章の進み具合。見つけた手記と、抜けたかどうか
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const updateProgress = useCallback((update: (prev: Progress) => Progress) => {
    // 別のタブで進めた分を消さないよう、保存済みの値に足す
    const next = update(loadProgress());
    saveProgress(next);
    setProgress(next);
  }, []);

  const [foundNote, setFoundNote] = useState<number | null>(null);
  const onNoteFound = useCallback((id: number) => {
    updateProgress(prev => ({ ...prev, notes: [...new Set([...prev.notes, id])] }));
    setFoundNote(id);
  }, [updateProgress]);
  // ポーズ中は、読み終わるまで消さない
  useEffect(() => {
    if (foundNote === null || paused) return;
    const timer = setTimeout(() => setFoundNote(null), NOTE_DURATION);
    return () => clearTimeout(timer);
  }, [foundNote, paused]);

  // ハイスコアの読み込み
  useEffect(() => {
    Promise.all(Object.keys(CONFIG.difficulties).map(d => getHighScore('maze_horror', d))).then(
      scores => {
        const newScores: Record<string, number> = {};
        Object.keys(CONFIG.difficulties).forEach((k, i) => {
          newScores[k] = scores[i];
        });
        setHighScores(newScores);
      }
    );
  }, []);

  // アンマウント時に BGM を確実に停止する（プレイ中のルート離脱対策）
  useEffect(() => () => audioService.stopBGM(), []);

  // ゲーム終了処理
  const endGame = useCallback(
    (type: keyof typeof CONTENT.stories) => {
      audioService.stopBGM();
      const g = gameRef.current;
      if (g) {
        setResultData({
          score: g.score,
          stats: g.stats,
          hitCause: g.hitCause,
          breakdown: g.scoreBreakdown,
          time: Math.floor((CONFIG.difficulties[diff].time * 1000 - g.time) / 1000),
        });
        saveScore('maze_horror', g.score, diff).then(() => {
          if (g.score > (highScores[diff] || 0)) {
            setHighScores(prev => ({ ...prev, [diff]: g.score }));
          }
        });
      }
      if (type === 'victory') updateProgress(prev => ({ ...prev, chapterCleared: true }));
      setPaused(false);
      setStoryType(type);
      setScreen('story');
    },
    [diff, highScores, updateProgress]
  );

  // ポーズトグル
  const togglePause = useCallback(() => {
    setPaused(prev => {
      if (!prev) {
        audioService.stopBGM();
      } else {
        audioService.startBGM();
      }
      return !prev;
    });
  }, []);

  // ポーズにするだけの操作。続けて呼ばれても再開しない
  const pauseGame = useCallback(() => {
    audioService.stopBGM();
    setPaused(true);
  }, []);

  // ポーズから途中でやめる。負けたわけではないので、物語も結果の保存も挟まない
  const quitToTitle = useCallback(() => {
    audioService.stopBGM();
    setPaused(false);
    setScreen('title');
  }, []);

  // タッチの小石ボタン。GameController が次のフレームで消費する
  const throwStone = useCallback(() => {
    throwRef.current = true;
  }, []);

  // 入力管理
  const { keysRef } = useInput(screen, togglePause, pauseGame);

  // 迷宮を作ってプレイ画面へ進む
  const enterMaze = useCallback((d: Difficulty) => {
    introSeenRef.current = true;
    throwRef.current = false;
    setPaused(false);
    setFoundNote(null);
    gameRef.current = gameStateFactory.create(d, loadProgress().notes);
    audioService.startBGM(); // 従来 useGameLoop が担っていた BGM 開始を移設
    setScreen('playing');
  }, []);

  // ゲーム開始
  const startGame = useCallback((d: Difficulty) => {
    setDiff(d);
    if (introSeenRef.current) {
      enterMaze(d);
      return;
    }
    setStoryType('intro');
    setScreen('story');
  }, [enterMaze]);

  // ストーリー完了時
  const onStoryDone = useCallback(() => {
    if (storyType === 'intro') enterMaze(diff);
    else setScreen('title');
  }, [storyType, diff, enterMaze]);

  const playChapterSound = useCallback(() => audioService.play('chapter', 0.6), []);

  if (screen === 'title') return <TitleScreen onStart={startGame} highScores={highScores} progress={progress} />;
  if (screen === 'story')
    return (
      <ResultScreen
        type={storyType}
        notesFound={progress.notes.length}
        onChapterCard={playChapterSound}
        onDone={onStoryDone}
        onRetry={storyType === 'intro' ? undefined : () => enterMaze(diff)}
        difficultyLabel={CONFIG.difficulties[diff].label}
        {...resultData}
        highScore={highScores[diff]}
      />
    );

  const mazeSize = gameRef.current?.maze.length || 0;

  return (
    <PageContainer>
      <LabyrinthScene
        gameRef={gameRef}
        keysRef={keysRef}
        minimapCanvasRef={minimapCanvasRef}
        paused={paused}
        diff={diff}
        highScores={highScores}
        onHudUpdate={setHud}
        onGameEnd={endGame}
        alertMarkers={alertMarkers}
        throwRef={throwRef}
        onAlert={onAlert}
        onNoteFound={onNoteFound}
        fullScreen={!showsTouchControls}
      />
      <HUD h={hud} onPause={togglePause} />
      {showsTouchControls && (
        <Controls keysRef={keysRef} hiding={hud.hide} canHide={hud.canHide} energy={hud.energy} stamina={hud.stamina}
          sprinting={hud.sprinting} speedCharges={hud.speedCharges} boostActive={hud.boostActive}
          stones={hud.stones} onThrowStone={throwStone} />
      )}
      {mazeSize > 0 && (
        <Minimap
          canvasRef={minimapCanvasRef}
          size={mazeSize}
        />
      )}
      {foundNote !== null && <FoundNoteCard id={foundNote} found={progress.notes.length} />}
      <MessageOverlay $visible={!!(gameRef.current && gameRef.current.msgTimer > 0)}>
        {gameRef.current?.msg}
      </MessageOverlay>
      {paused && (
        <Overlay>
          <ModalContent>
            <h2 style={{ fontSize: '2rem', fontWeight: 'bold', color: '#e6b450', marginBottom: '1rem' }}>
              ポーズ
            </h2>
            <p style={{ color: '#9ca3af', marginBottom: '1.5rem' }}>
              「再開」ボタンか Esc キーで続きから遊べます
            </p>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <ControlBtn
                onClick={togglePause}
                style={{ width: 'auto', padding: '0.75rem 2rem', backgroundColor: 'rgba(92, 60, 24, 0.95)', borderColor: '#c9a878' }}
              >
                再開
              </ControlBtn>
              <ControlBtn
                onClick={quitToTitle}
                style={{ width: 'auto', padding: '0.75rem 2rem' }}
              >
                タイトルへ
              </ControlBtn>
            </div>
          </ModalContent>
        </Overlay>
      )}
    </PageContainer>
  );
}
