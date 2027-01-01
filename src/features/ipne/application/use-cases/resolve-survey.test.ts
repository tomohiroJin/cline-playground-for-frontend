/**
 * 調査（進み具合・警報・終えたときの報酬）のテスト
 */
import { SeededRandomProvider } from '../../__tests__/helpers/scenario-helpers';
import { createTestEnemy, createTestMap, createTestWall } from '../../__tests__/test-utils';
import { GAME_BALANCE } from '../../domain/config/game-balance';
import { getStageConfig } from '../../domain/config/stage-config';
import { createPlayer } from '../../domain/entities/player';
import { manhattanDistance } from '../../domain/services/geometry-service';
import { SurveyPoint, SurveyState } from '../../domain/types/survey';
import { Player } from '../../domain/types/player';
import { WallType } from '../../domain/types/gimmicks';
import { TileType } from '../../domain/types/world';
import { SequentialIdGenerator } from '../../infrastructure/id/sequential-id-generator';
import { ResolveSurveyInput, resolveSurvey } from './resolve-survey';

const { survey } = GAME_BALANCE;
const TICK_MS = GAME_BALANCE.enemyAi.updateIntervalMs;
const TICKS_TO_FINISH = Math.ceil(survey.durationMs / TICK_MS);
const map = createTestMap(16, 16);
const point = (overrides: Partial<SurveyPoint> = {}): SurveyPoint =>
  ({ id: 'survey-1', x: 8, y: 8, progress: 0, state: SurveyState.UNTOUCHED, ...overrides });
const playerAt = (x: number, y: number, overrides: Partial<Player> = {}): Player => ({ ...createPlayer(x, y), ...overrides });

const resolve = (player: Player, points: SurveyPoint[], overrides: Partial<ResolveSurveyInput> = {}) => resolveSurvey({
  player, points, enemies: [], map, walls: [], stageConfig: getStageConfig(1), currentTime: 1000,
  random: new SeededRandomProvider(3), idGenerator: new SequentialIdGenerator(), ...overrides,
});
const almostDone = point({ progress: 0.99, state: SurveyState.SURVEYING });

describe('調査の進み方', () => {
  it.each([['上', 8, 8], ['隣', 7, 8]])('地点の%sに立つと進む', (_, x, y) => {
    const { points } = resolve(playerAt(x, y), [point()]);
    expect(points[0]).toMatchObject({ state: 'surveying', progress: TICK_MS / survey.durationMs });
  });

  it('斜めや、離れた所では進まず、状態も変わらない', () => {
    const points = [point()];
    expect(resolve(playerAt(7, 7), points).points).toBe(points);
    expect(resolve(playerAt(6, 8), points).points).toBe(points);
  });

  it('離れると止まるが、進んだ分は残り、戻ると続きから進む', () => {
    const left = resolve(playerAt(3, 3), [point({ progress: 0.4, state: SurveyState.SURVEYING })]).points[0];
    expect(left).toMatchObject({ state: 'paused', progress: 0.4 });
    const back = resolve(playerAt(7, 8), [left]).points[0];
    expect(back.state).toBe('surveying');
    expect(back.progress).toBeGreaterThan(0.4);
  });

  it('決めた時間だけ立っていると終わる', () => {
    let points: SurveyPoint[] = [point()];
    for (let i = 0; i < TICKS_TO_FINISH - 1; i++) ({ points } = resolve(playerAt(7, 8), points));
    expect(points[0].state).toBe('surveying');
    expect(resolve(playerAt(7, 8), points).points[0]).toMatchObject({ state: 'done', progress: 1 });
  });
});

describe('警報', () => {
  it('調べ始めた瞬間に、敵が現れる', () => {
    const { enemies, events } = resolve(playerAt(7, 8), [point()]);
    expect(events).toEqual([{ type: 'alarm', point: expect.objectContaining({ id: 'survey-1' }) }]);
    expect(enemies).toHaveLength(2);
  });

  it('同じ地点では、離れて戻っても1回しか鳴らない', () => {
    const { enemies, events } = resolve(playerAt(7, 8), [point({ progress: 0.2, state: SurveyState.PAUSED })]);
    expect(events).toEqual([]);
    expect(enemies).toHaveLength(0);
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8])('現れる敵は、2マス以上離れた歩ける場所に、重ならずに出る（種%d）', seed => {
    const player = playerAt(7, 8);
    const resident = createTestEnemy('patrol', 9, 9);
    const { enemies } = resolve(player, [point()], { random: new SeededRandomProvider(seed), enemies: [resident] });
    expect(enemies[0]).toBe(resident);
    for (const enemy of enemies.slice(1)) {
      expect(manhattanDistance(enemy, player)).toBeGreaterThanOrEqual(2);
      expect(map[enemy.y][enemy.x]).toBe(TileType.FLOOR);
    }
    expect(new Set(enemies.map(({ x, y }) => `${x},${y}`)).size).toBe(enemies.length);
  });

  it('現れた敵は、しばらく動きも攻撃もしない', () => {
    const { enemies } = resolve(playerAt(7, 8), [point()]);
    for (const enemy of enemies) {
      expect(enemy.appearedAt).toBe(1000);
      expect(enemy.attackCooldownUntil).toBeGreaterThanOrEqual(1000 + survey.reinforcementDelayMs);
      expect(enemy.lastMoveAt).toBeGreaterThanOrEqual(1000 + survey.reinforcementDelayMs - 1000 / enemy.speed);
    }
  });

  it('壁の向こう側の、歩いて来られない場所には出ない', () => {
    const divided = map.map((row, y) => row.map((tile, x) => (x === 10 && y > 0 ? TileType.WALL : tile)));
    for (const seed of [1, 2, 3, 4, 5]) {
      const { enemies } = resolve(playerAt(9, 8), [point()], { map: divided, random: new SeededRandomProvider(seed) });
      expect(enemies.every(({ x }) => x < 10)).toBe(true);
    }
    expect(resolve(playerAt(9, 8), [point()], { map: divided, walls: [createTestWall(WallType.PASSABLE, 10, 8)] }).enemies).toHaveLength(2);
  });
});

describe('調べ終えたとき', () => {
  const other = point({ id: 'survey-2', x: 2, y: 2 });

  it('記録を1つ読め、調査の成果を1つ選べる。レベルは上がらない', () => {
    const result = resolve(playerAt(7, 8), [almostDone, other]);
    expect(result.player).toMatchObject({ surveyLog: ['1-1'], knownRecords: ['1-1'], pendingInsights: 1, level: 1 });
    expect(result.events).toEqual([
      { type: 'completed', point: expect.objectContaining({ id: 'survey-1' }), recordId: '1-1', isStageComplete: false },
    ]);
  });

  it('前の挑戦で読んだ記録は後回しにし、累計には重ねて数えない', () => {
    const unread = resolve(playerAt(7, 8, { knownRecords: ['1-1'] }), [almostDone, other]).player;
    expect(unread).toMatchObject({ surveyLog: ['1-2'], knownRecords: ['1-1', '1-2'] });
    const all = ['1-1', '1-2', '1-3'];
    expect(resolve(playerAt(7, 8, { knownRecords: all }), [almostDone, other]).player)
      .toMatchObject({ surveyLog: ['1-1'], knownRecords: all });
  });

  it('そのステージの全部を調べ終えると、偽の地点が残っていても HP が全回復する', () => {
    const done = point({ id: 'survey-2', x: 2, y: 2, progress: 1, state: SurveyState.DONE });
    const decoy = point({ id: 'survey-3', x: 13, y: 13, isDecoy: true });
    const result = resolve(playerAt(7, 8, { hp: 1 }), [almostDone, done, decoy]);
    expect(result.player.hp).toBe(result.player.maxHp);
    expect(result.events[0]).toMatchObject({ isStageComplete: true });
  });

  it('終えた地点に立っていても、何も起きない', () => {
    const points = [point({ progress: 1, state: SurveyState.DONE })];
    expect(resolve(playerAt(7, 8), points)).toMatchObject({ points, events: [], map });
  });
});

describe('調査の成果の効き目', () => {
  it('速記で調査が速く進み、静かな手で警報の敵が減る', () => {
    const player = playerAt(7, 8, { insights: ['swiftHand', 'quietHand'] });
    const { points, enemies } = resolve(player, [point()]);
    expect(points[0].progress).toBeCloseTo((TICK_MS / survey.durationMs) * (1 + GAME_BALANCE.insights.surveySpeed));
    expect(enemies).toHaveLength(1);
  });
});

describe('まねた光（第二層）', () => {
  it('触れると崩れて消え、敵だけが現れる', () => {
    const real = point({ id: 'survey-2', x: 2, y: 2 });
    const result = resolve(playerAt(7, 8), [point({ isDecoy: true }), real], { stageConfig: getStageConfig(2) });
    expect(result.points).toEqual([real]);
    expect(result.enemies.length).toBeGreaterThan(0);
    expect(result.player.pendingInsights).toBe(0);
    expect(result.events[0].type).toBe('decoy');
  });
});

describe('塞がる道（第三層）', () => {
  const stageConfig = getStageConfig(3);
  const open = createTestMap(24, 24);
  const center = { x: 12, y: 12 };
  const start = () => resolve(playerAt(11, 12), [point(center)], { stageConfig, map: open });

  it('調べ始めると周りをひと回り塞ぎ、警報の敵はその中に出る', () => {
    const { map: sealed, enemies } = start();
    const distance = GAME_BALANCE.layer.sealDistance;
    expect(sealed[12][12 + distance]).toBe(TileType.WALL);
    expect(sealed[12 - distance][12]).toBe(TileType.WALL);
    expect(open[12][12 + distance]).toBe(TileType.FLOOR);
    for (const { x, y } of enemies) {
      expect(Math.max(Math.abs(x - 12), Math.abs(y - 12))).toBeLessThan(distance);
    }
  });

  it('調べ終えると元の地図に戻る', () => {
    const { map: sealed, points } = start();
    const nearlyDone = points.map(sealedPoint => ({ ...sealedPoint, progress: 0.99 }));
    const result = resolve(playerAt(11, 12), nearlyDone, { stageConfig, map: sealed });
    expect(result.map).toEqual(open);
    expect(result.points[0].seal).toBeUndefined();
  });

  it('調べ終えなくても、離れていても、時間が来れば開く', () => {
    const { map: sealed, points } = start();
    const later = (elapsed: number) => resolve(playerAt(9, 9), points, { stageConfig, map: sealed, currentTime: 1000 + elapsed });
    expect(later(GAME_BALANCE.layer.sealDurationMs - 1).map).toBe(sealed);
    expect(later(GAME_BALANCE.layer.sealDurationMs).map).toEqual(open);
  });

  it('ほかの層では塞がらない', () => {
    expect(resolve(playerAt(7, 8), [point()]).map).toBe(map);
  });
});

describe('壁の脈（第四層）', () => {
  it('光っている間は、調査が速く進む', () => {
    const progressAt = (currentTime: number) =>
      resolve(playerAt(7, 8), [point()], { stageConfig: getStageConfig(4), currentTime }).points[0].progress;
    expect(progressAt(GAME_BALANCE.layer.pulsePeriodMs - 1)).toBeCloseTo(progressAt(0) * GAME_BALANCE.layer.pulseSurveySpeed);
  });
});
