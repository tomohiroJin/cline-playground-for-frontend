/**
 * 自動操作で通しで遊んだ結果の記録
 *
 * 種と時刻を固定し、敵を倒しながら鍵を取ってゴールへ向かう。操作のたびに、画面へ渡る状態・
 * 音の順番・次の乱数の要約を比べるので、移動や攻撃の処理の順番が変わると失敗する。
 */
import React from 'react';
import { createHash } from 'crypto';
import { act, render } from '@testing-library/react';
import { createSeededRandom } from '../../../tests/seeded-random';
import { canMove } from '../domain/services/collision-service';
import { ItemType } from '../domain/types/items';
import { PlayerClass, StatType } from '../domain/types/player';
import { Direction } from '../domain/types/world';
import type { DirectionValue, Position } from '../domain/types/world';
import IpnePage from './IpnePage';
import type { GameScreen } from './screens/Game';

type GameScreenProps = React.ComponentProps<typeof GameScreen>;

const mockScreens: { name: string; props: Record<string, unknown> }[] = [];
const mockSounds: string[] = [];
let mockFinalStage: number | undefined;

/** 画面に渡された props を控えるだけの部品を作る（jest.mock より先に使えるように function で書く） */
function mockCapture(name: string) {
  return (props: Record<string, unknown>) => {
    mockScreens.push({ name, props });
    return null;
  };
}

/** 物語の本文は遊びの記録に含めない（文章を直すたびに失敗しないように） */
function mockStorySlides({ story, onFinish }: { story: { id: string }; onFinish: () => void }) {
  mockScreens.push({ name: story.id === 'story_0' ? 'prologue' : 'stageStory', props: { onFinish } });
  return null;
}

jest.mock('./screens/Title', () => ({ TitleScreen: mockCapture('title') }));
jest.mock('./screens/StorySlides', () => ({ StorySlides: mockStorySlides }));
jest.mock('./screens/Game', () => ({ GameScreen: mockCapture('game') }));
jest.mock('./screens/GameModals', () => ({
  ClassSelectScreen: mockCapture('classSelect'),
  LevelUpOverlayComponent: mockCapture('levelUp'),
}));
jest.mock('./screens/InsightOverlay', () => ({ InsightOverlay: mockCapture('insight') }));
jest.mock('./screens/Clear', () => ({ GameOverScreen: mockCapture('gameOver') }));
jest.mock('./screens/StageClear', () => ({ StageClearScreen: mockCapture('stageClear') }));
jest.mock('./screens/StageReward', () => ({ StageRewardScreen: mockCapture('stageReward') }));
jest.mock('./screens/FinalClear', () => ({ FinalClearScreen: mockCapture('finalClear') }));
jest.mock('./hooks/use-game-audio', () => ({ useGameAudio: () => ({}) }));
jest.mock('../infrastructure/audio/sound-effect', () =>
  new Proxy({}, {
    get: (_target, name) => (name === '__esModule' ? true : (...args: unknown[]) => {
      mockSounds.push([String(name), ...args].join(':'));
    }),
  })
);
jest.mock('../domain/config/stage-config', () => {
  const actual = jest.requireActual('../domain/config/stage-config');
  return {
    ...actual,
    isFinalStage: (stage: number) => (mockFinalStage === undefined ? actual.isFinalStage(stage) : stage === mockFinalStage),
  };
});

const STEPS: readonly { direction: DirectionValue; dx: number; dy: number }[] = [
  { direction: Direction.UP, dx: 0, dy: -1 },
  { direction: Direction.DOWN, dx: 0, dy: 1 },
  { direction: Direction.LEFT, dx: -1, dy: 0 },
  { direction: Direction.RIGHT, dx: 1, dy: 0 },
];

/** 目的地への最短の1歩目と距離を求める */
const findStep = ({ map, walls, player }: GameScreenProps, targets: readonly Position[]) => {
  const goals = new Set(targets.map(({ x, y }) => `${x},${y}`));
  const seen = new Set([`${player.x},${player.y}`]);
  let front: { x: number; y: number; first?: DirectionValue }[] = [{ x: player.x, y: player.y }];
  for (let distance = 1; front.length > 0; distance++) {
    const next: typeof front = [];
    for (const from of front) {
      for (const { direction, dx, dy } of STEPS) {
        const x = from.x + dx;
        const y = from.y + dy;
        const first = from.first ?? direction;
        if (goals.has(`${x},${y}`)) return { direction: first, distance };
        if (seen.has(`${x},${y}`) || !canMove(map, x, y, walls)) continue;
        seen.add(`${x},${y}`);
        next.push({ x, y, first });
      }
    }
    front = next;
  }
  return undefined;
};

/** 次の操作を決めて行う。近くの敵を倒し、鍵を取り、ゴールへ向かう */
const playStep = (game: GameScreenProps, turn: number, ignoresKey: boolean): void => {
  const enemies = game.enemies.filter(enemy => enemy.hp > 0);
  const near = findStep(game, enemies);
  if (near && near.distance <= 1) {
    // たまに敵へぶつかり、被弾の処理も通す
    if (turn % 23 === 0) return game.onMove(near.direction);
    if (game.player.direction !== near.direction) return game.onTurn(near.direction);
    return game.onAttack();
  }
  if (turn % 17 === 0) return game.onAttack();
  // たまに向いている方へ進み、壁にぶつかる処理も通す
  if (turn % 13 === 0) return game.onMove(game.player.direction);
  const key = game.items.filter(item => item.type === ItemType.KEY && !ignoresKey);
  const targets = near && near.distance <= 6 ? enemies : key.length > 0 ? key : [game.goalPos];
  const step = findStep(game, targets) ?? findStep(game, [game.goalPos]);
  if (step) game.onMove(step.direction);
};

interface Scenario {
  readonly name: string;
  readonly seed: number;
  readonly playerClass: string;
  readonly maxSteps: number;
  readonly finalStage?: number;
  /** 鍵を取らずにゴールへ向かう */
  readonly ignoresKey?: boolean;
}

const play = async ({ seed, playerClass, maxSteps, finalStage, ignoresKey }: Scenario) => {
  mockFinalStage = finalStage;
  const random = createSeededRandom(seed);
  jest.spyOn(Math, 'random').mockImplementation(random);
  render(<IpnePage />);
  const digest = createHash('sha256');
  const visited: string[] = [];
  const effects: Record<string, number> = {};
  let steps = 0;
  for (; steps < maxSteps; steps++) {
    // 画面の上に重なるもの（レベルアップの選択）を優先して操作する
    const { name, props } = mockScreens[mockScreens.length - 1];
    const call = (handler: string, ...args: unknown[]) => (props[handler] as (...values: unknown[]) => void)(...args);
    const game = mockScreens.filter(shown => shown.name === 'game').pop()?.props as GameScreenProps | undefined;
    if (visited[visited.length - 1] !== name) visited.push(name);
    if (name === 'finalClear' || name === 'gameOver') break;
    mockScreens.length = 0;
    mockScreens.push({ name, props });
    act(() => {
      if (name === 'title') call('onStart');
      if (name === 'classSelect') call('onSelect', playerClass);
      if (name === 'prologue' || name === 'stageStory') call('onFinish');
      if (name === 'stageClear') call('onNext');
      if (name === 'stageReward') call('onSelect', 'max_hp');
      if (name === 'levelUp') {
        const offer = props.offer as readonly string[];
        call('onChoose', offer.includes(StatType.ATTACK_POWER) ? StatType.ATTACK_POWER : offer[0]);
      }
      if (name === 'insight') call('onChoose', (props.offer as readonly string[])[0]);
      if (name === 'game' && game) {
        if (steps % 40 === 0) game.onMapToggle();
        if (game.pendingLevelPoints + game.player.pendingInsights > 0) game.onOpenLevelUpModal();
        else playStep(game, steps, ignoresKey ?? false);
      }
    });
    if (game) {
      // 演出の待ち行列は本来は描画が空にするので、ここで代わりに空にする
      for (const { type } of game.effectQueueRef?.current ?? []) effects[type] = (effects[type] ?? 0) + 1;
      digest.update(JSON.stringify([game.effectQueueRef?.current, game.floatingTextManagerRef?.current, game.comboStateRef?.current]));
      if (game.effectQueueRef) game.effectQueueRef.current = [];
      if (game.floatingTextManagerRef) game.floatingTextManagerRef.current.update(Date.now());
    }
    await act(async () => {
      jest.advanceTimersByTime(120);
    });
    const latest = mockScreens[mockScreens.length - 1];
    digest.update(latest.name);
    // 通し番号はテストの実行順で変わるので除く
    digest.update(JSON.stringify(latest.props, (field, value: unknown) => (field === 'id' ? undefined : value)));
  }
  const last = mockScreens[mockScreens.length - 1];
  const counts: Record<string, number> = {};
  for (const sound of mockSounds) counts[sound] = (counts[sound] ?? 0) + 1;
  return {
    steps,
    visited: visited.join(' → '),
    last: last.name === 'game' ? 'game' : JSON.parse(JSON.stringify(last.props)),
    effects,
    sounds: counts,
    soundOrder: createHash('sha256').update(mockSounds.join('\n')).digest('hex').slice(0, 12),
    saved: Object.entries({ ...localStorage }),
    digest: digest.digest('hex').slice(0, 16),
    next: random(),
  };
};

describe('自動操作で通しで遊んだ結果の記録', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-25T00:00:00Z') });
    mockScreens.length = 0;
    mockSounds.length = 0;
    localStorage.clear();
    // 初回だけ出るチュートリアルは、ここでは見終えたことにする
    localStorage.setItem('ipne_tutorial_completed', 'true');
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it.each<Scenario>([
    { name: '戦士で遊ぶ', seed: 1, playerClass: PlayerClass.WARRIOR, maxSteps: 2500 },
    { name: '盗賊で遊ぶ', seed: 2, playerClass: PlayerClass.THIEF, maxSteps: 2500 },
    { name: '最後のステージをクリアする', seed: 9, playerClass: PlayerClass.WARRIOR, maxSteps: 2500, finalStage: 1 },
    { name: '鍵を持たずにゴールへ行く', seed: 4, playerClass: PlayerClass.THIEF, maxSteps: 150, ignoresKey: true },
  ])('$name', async scenario => {
    const record = await play(scenario);
    // 途中で倒れる種になると、クリアの処理を通さなくなる
    if (scenario.finalStage) expect(record.visited).toMatch(/finalClear$/);
    expect(record).toMatchSnapshot();
  }, 60000);
});
