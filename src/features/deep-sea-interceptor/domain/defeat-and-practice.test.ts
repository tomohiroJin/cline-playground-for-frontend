import { entityFactory } from './entity-factory';
import { updateFrame } from './game-logic';
import { processPlayerDamage } from './player-contact';
import type { GameState, UiState } from './types';
import { buildGameState, buildUiState } from '../test-factories';

const NOW = 100_000;
const random = () => 0.5;
const PLAYER = { x: 400, y: 800 };
const VULNERABLE = { invincible: false, invincibleEndTime: 0, shieldEndTime: 0, lives: 1, combo: 0 };
const update = (gd: GameState, ui: UiState) => updateFrame(random, gd, ui, NOW, () => {});

describe('最後に当たったもの', () => {
  const enemyAt = (type: 'basic' | 'mine') => [entityFactory.enemy(random, type, PLAYER.x, PLAYER.y)];
  const vent = { x: PLAYER.x, width: 80, active: true, startTime: 0, warningTime: 0 };

  test.each([
    ['bullet', [], [entityFactory.enemyBullet(random, PLAYER.x, PLAYER.y, { x: 0, y: 0 })], []],
    ['body', enemyAt('basic'), [], []],
    ['mine', enemyAt('mine'), [], []],
    ['vent', [], [], [vent]],
  ] as const)('%s を区別すること', (cause, enemies, bullets, vents) => {
    expect(processPlayerDamage(PLAYER, [...enemies], [...bullets], VULNERABLE, NOW, [...vents]).cause).toBe(cause);
  });

  test('当たっていなければ無いこと', () => {
    expect(processPlayerDamage(PLAYER, [], [], VULNERABLE, NOW).cause).toBeUndefined();
  });

  test('ライフが尽きたとき、ゲームの状態に残ること', () => {
    const gd = buildGameState({ gameStartTime: NOW, player: { ...PLAYER }, enemies: enemyAt('basic') });
    expect(update(gd, buildUiState({ lives: 1 })).event).toBe('gameover');
    expect(gd.lastDamageCause).toBe('body');
  });
});

describe('練習', () => {
  const lose = (isPractice: boolean) => {
    const gd = buildGameState({ gameStartTime: NOW, player: { ...PLAYER }, enemies: [entityFactory.enemy(random, 'basic', PLAYER.x, PLAYER.y)] });
    return update(gd, buildUiState({ lives: 1, score: 5000, highScore: 100, isPractice })).uiState.highScore;
  };
  const clear = (isPractice: boolean) => {
    const gd = buildGameState({ gameStartTime: NOW, bossDefeated: true, bossDefeatedTime: NOW - 3000 });
    return update(gd, buildUiState({ stage: 5, score: 5000, highScore: 100, isPractice })).uiState.highScore;
  };

  test('失敗してもクリアしても、最高得点を変えないこと', () => {
    expect([lose(true), clear(true)]).toEqual([100, 100]);
  });

  test('最初からの回では、最高得点を更新すること', () => {
    expect([lose(false), clear(false)]).toEqual([5000, 5000]);
  });

  test('次の面に入ったとき、その時の強さを残すこと', () => {
    const gd = buildGameState({ gameStartTime: NOW, bossDefeated: true, bossDefeatedTime: NOW - 3000 });
    update(gd, buildUiState({ stage: 2, power: 4, speedLevel: 2 }));
    expect(gd.stageEntry).toEqual({ power: 4, speedLevel: 2 });
  });
});
