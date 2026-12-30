// 自由対戦の1レース分の状態と、その初期化
//
// ゲームループは毎フレーム、この状態を直接書き換える。

import type React from 'react';
import { createGameClock } from '../../application/game-clock';
import { createIdleDraft, type DraftProcessorState } from '../../application/draft-processor';
import type { TouchState } from '../../application/ports/input-port';
import { createDeck } from '../../domain/card/deck';
import type { DeckState } from '../../domain/card/types';
import type { Confetti, Decoration, Particle, Spark } from '../../domain/effect/types';
import { createTracker, type HighlightTrackerState } from '../../domain/highlight/highlight';
import type { HighlightEvent, HighlightType } from '../../domain/highlight/types';
import { createPlayers } from '../../domain/player/player-factory';
import type { Player } from '../../domain/player/types';
import { GAME } from '../../domain/race/constants';
import type { ProgressSample } from '../../domain/race/race-progress';
import { clamp, randomInt, safeIndex } from '../../domain/shared/math-utils';
import type { Point } from '../../domain/shared/types';
import { COURSES } from '../../domain/track/course';
import { calculateStartLine, getTrackInfo } from '../../domain/track/track';
import type { Course, StartLine } from '../../domain/track/types';
import { COLORS, RENDER } from '../../infrastructure/renderer/constants';
import { createDecoration } from '../../infrastructure/renderer/effect-factory';
import { OPTIONS } from '../constants';

/** メニューで選んだ内容（コース・速さ・CPU・色は選択肢の番号） */
export interface RaceSettings {
  readonly mode: string;
  /** 放置すると始まるデモ走行か */
  readonly demo: boolean;
  readonly course: number;
  readonly speed: number;
  readonly cpu: number;
  readonly laps: number;
  readonly colors: readonly [number, number];
}

/** 1台分の結果 */
export interface RacerResult {
  readonly name: string;
  readonly color: string;
  readonly isCpu: boolean;
  readonly isFinished: boolean;
  /** 走り終えたタイム。走り終えていなければ、勝った車との差から見積もったタイム */
  readonly timeMs: number;
  /** 走り終えた周のタイム */
  readonly lapTimes: readonly number[];
  /** いちばん速かった周。1周もしていなければ null */
  readonly fastestLapMs: number | null;
}

/** 結果の画面に出す内容 */
export interface RaceResults {
  readonly racers: readonly RacerResult[];
  readonly winnerIndex: number;
  /** 勝った車と負けた車の差。1人で走った時は null */
  readonly gapMs: number | null;
}

/** 人が運転した車ごとの、ハイライトの合計 */
export interface RacerHighlights {
  readonly name: string;
  readonly summary: readonly { type: HighlightType; count: number; totalScore: number }[];
}

/** 画面とのやり取り。レース中に変わる値は ref で受け取る */
export interface RaceControls {
  readonly phase: React.RefObject<string>;
  readonly paused: React.RefObject<boolean>;
  readonly winner: React.RefObject<string | null>;
  readonly cardsEnabled: React.RefObject<boolean>;
  readonly keys: React.RefObject<Record<string, boolean>>;
  readonly touch: React.RefObject<TouchState>;
  setPhase(phase: string): void;
  onDemoEnd(): void;
  /** レースが終わった。p1Time は P1 が完走した時だけ渡す */
  onFinish(results: RaceResults, highlights: readonly RacerHighlights[], p1Time: number | null): void;
}

/** 1周した人のカード選択 */
export interface DraftTrigger {
  readonly playerIndex: number;
  readonly lap: number;
}

/** 1レース分の状態 */
export interface RaceSession {
  readonly mode: string;
  readonly demo: boolean;
  readonly course: Course;
  readonly baseSpeed: number;
  readonly cpuSkill: number;
  readonly maxLaps: number;
  readonly startLine: StartLine;
  readonly decorations: Decoration[];

  /** ポーズ中に進まない時刻。残り時間と通知に使う */
  readonly gameNow: () => number;
  /** カードを選んでいる間も進まない時刻。レースとラップの時間に使う */
  readonly raceNow: () => number;
  readonly syncClocks: (paused: boolean, drafting: boolean) => void;
  /** 裏のタブなどでレースを進めなかった時間（ms）を、どちらの時計からも除く */
  readonly skipTime: (ms: number) => void;
  readonly countdownStart: number;
  readonly demoStart: number;
  raceStart: number;
  isRunning: boolean;

  players: Player[];
  decks: DeckState[];
  draft: DraftProcessorState;
  readonly draftedLaps: Set<string>;
  readonly pendingDrafts: DraftTrigger[];

  /** 車ごとの、進み具合の記録（差を測るのに使う） */
  readonly progressSamples: ProgressSample[][];
  highlights: HighlightTrackerState;
  readonly notifications: (HighlightEvent & { displayTime: number; startTime: number })[];
  cpuCardNotification: { cardName: string; cardIcon: string; startTime: number } | null;
  /** 次の周へ入った知らせ。startTime は raceNow の時刻（カードを選んでいる間は進まない） */
  lapAnnouncement: { text: string; startTime: number } | null;

  particles: Particle[];
  sparks: Spark[];
  readonly confetti: Confetti[];
  shake: number;
  lastCountdown: number;
  engineOn: boolean;
}

/** 同時に出すハイライト通知の数 */
const MAX_NOTIFICATIONS = 1;

/** コースに重ならない場所へ飾りを置く */
const placeDecorations = (points: Point[]): Decoration[] => {
  const decorations: Decoration[] = [];
  for (let i = 0; i < RENDER.decoCount; i++) {
    let x = 0, y = 0, ok = false, att = 0;
    while (!ok && att++ < 50) {
      x = Math.random() * 860 + 20;
      y = Math.random() * 660 + 20;
      ok = getTrackInfo(x, y, points, GAME.TRACK_WIDTH).dist > GAME.TRACK_WIDTH + 30;
    }
    if (ok) decorations.push(createDecoration(x, y));
  }
  return decorations;
};

const createRacers = ({ mode, demo, colors }: RaceSettings, pts: Point[]): Player[] => {
  const startAngle = pts.length >= 2 ? Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) : 0;
  const col1 = COLORS.car[demo ? randomInt(Math.random, 6) : clamp(colors[0], 0, 5)];
  const col2 = COLORS.car[demo ? randomInt(Math.random, 6) : clamp(colors[1], 0, 5)];
  const isCpuRival = demo || mode === 'cpu';
  const players = createPlayers(
    mode === 'solo' && !demo ? 'solo' : isCpuRival ? 'cpu' : '2p',
    pts[0],
    startAngle,
    [col1, col2],
    ['P1', isCpuRival ? 'CPU' : 'P2'],
  );
  // デモ走行は2台とも CPU が運転する
  return demo ? players.map(p => ({ ...p, isCpu: true })) : players;
};

/** レースの準備。乱数はコース → 車の色 → 山札 → 飾りの順に引く */
export const createRaceSession = (settings: RaceSettings): RaceSession => {
  const { mode, demo } = settings;
  const courseIndex = demo ? randomInt(Math.random, COURSES.length) : clamp(settings.course, 0, COURSES.length - 1);
  const course = COURSES[courseIndex] || COURSES[0];
  const players = createRacers(settings, course.points);
  const decks = [createDeck(Math.random), createDeck(Math.random)];
  const decorations = placeDecorations(course.points);

  const clock = createGameClock();
  const raceClock = createGameClock();
  const gameNow = () => clock.now(Date.now());

  return {
    mode,
    demo,
    course,
    baseSpeed: safeIndex(OPTIONS.speed, settings.speed, OPTIONS.speed[1]).value,
    cpuSkill: safeIndex(OPTIONS.cpu, settings.cpu, OPTIONS.cpu[1]).skill,
    maxLaps: settings.laps,
    startLine: calculateStartLine(course.points, GAME.TRACK_WIDTH),
    decorations,

    gameNow,
    raceNow: () => raceClock.now(Date.now()),
    syncClocks: (paused, drafting) => {
      clock.setPaused(paused, Date.now());
      raceClock.setPaused(paused || drafting, Date.now());
    },
    skipTime: (ms) => {
      clock.skip(ms);
      raceClock.skip(ms);
    },
    countdownStart: gameNow(),
    demoStart: demo ? Date.now() : 0,
    raceStart: 0,
    isRunning: true,

    players,
    decks,
    draft: createIdleDraft(),
    draftedLaps: new Set(),
    pendingDrafts: [],

    progressSamples: players.map(() => []),
    highlights: createTracker(players.length),
    notifications: [],
    cpuCardNotification: null,
    lapAnnouncement: null,

    particles: [],
    sparks: [],
    confetti: [],
    shake: 0,
    lastCountdown: 4,
    engineOn: false,
  };
};

/** ハイライトの検出結果を取り込み、人の車に起きていれば通知を出す */
export const applyHighlight = (
  session: RaceSession,
  { tracker, event }: { tracker: HighlightTrackerState; event: HighlightEvent | null },
): void => {
  session.highlights = tracker;
  if (!event || session.players[event.player].isCpu) return;
  if (session.notifications.length >= MAX_NOTIFICATIONS) session.notifications.shift();
  session.notifications.push({ ...event, displayTime: 0, startTime: session.gameNow() });
};
