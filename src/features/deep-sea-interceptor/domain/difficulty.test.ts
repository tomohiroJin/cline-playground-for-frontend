import { CONFIG, STAGE_CONFIG } from './constants';
import { entityFactory } from './entity-factory';
import { updateFrame } from './game-logic';
import { buildBullet, buildEnemy, buildEnemyBullet, buildGameState, buildItem, buildUiState } from '../test-factories';
import type { Difficulty, GameState, UiState } from './types';

const NOW = 1_000_000;
const noSound = () => {};
/** 敵の出現やアイテムが混ざらない乱数 */
const quiet = () => 0.99;

/** 同じ敵を1体ずつ倒し、ボスの警告が出るまでの数を数える */
const countKillsToBoss = (stage: number, difficulty: Difficulty): number => {
  const gd = buildGameState({ gameStartTime: NOW, midBossSpawned: true });
  let ui: UiState = buildUiState({ stage, difficulty });
  let kills = 0;
  while (!gd.bossWarning) {
    Object.assign(gd, {
      spawnTimer: 0,
      items: [],
      enemies: [buildEnemy({ x: 100, y: 300, speed: 0 })],
      bullets: [buildBullet({ x: 100, y: 300, speed: 0 })],
    });
    ui = updateFrame(quiet, gd, ui, NOW + kills * 16, noSound).uiState;
    kills++;
  }
  return kills;
};

describe('難易度とステージの長さ', () => {
  it.each([1, 2, 3, 4, 5])('ステージ%i のボスまでに倒す数が、CADET ≤ STANDARD ≤ ABYSS になること', stage => {
    const [cadet, standard, abyss] = (['cadet', 'standard', 'abyss'] as const).map(d => countKillsToBoss(stage, d));
    expect(cadet).toBeLessThanOrEqual(standard);
    expect(standard).toBeLessThanOrEqual(abyss);
  });

  it('STANDARD では、設定どおりの得点でボスが出ること', () => {
    const warned = (score: number) => {
      const gd = buildGameState({ midBossSpawned: true });
      updateFrame(quiet, gd, buildUiState({ score }), NOW, noSound);
      return gd.bossWarning;
    };
    expect(warned(STAGE_CONFIG[1].bossScore - 1)).toBe(false);
    expect(warned(STAGE_CONFIG[1].bossScore)).toBe(true);
  });
});

describe('難易度と敵弾の速さ', () => {
  const bulletSpeed = (difficulty: Difficulty, enemyType: 'shooter' | 'midboss1' | 'boss1') => {
    const gd = buildGameState({ enemies: [entityFactory.enemy(quiet, enemyType, 400, 100)] });
    updateFrame(quiet, gd, buildUiState({ stage: 2, difficulty }), NOW, noSound);
    const [bullet] = gd.enemyBullets;
    return Math.hypot(bullet.vx, bullet.vy);
  };

  it.each(['shooter', 'midboss1', 'boss1'] as const)('%s の弾は CADET が遅く、ABYSS が速いこと', enemyType => {
    const standard = bulletSpeed('standard', enemyType);
    expect(bulletSpeed('cadet', enemyType)).toBeCloseTo(standard * 0.8);
    expect(bulletSpeed('abyss', enemyType)).toBeCloseTo(standard * 1.2);
  });
});

describe('被弾とアイテム', () => {
  const player = { x: 400, y: 700 };
  const step = (game: Partial<GameState>, ui: Partial<UiState>) =>
    updateFrame(quiet, buildGameState({ player: { ...player }, ...game }), buildUiState(ui), NOW, noSound).uiState;

  it('被弾するとパワーが1下がり、1より下がらないこと', () => {
    const hit = { enemyBullets: [buildEnemyBullet({ ...player, vy: 0 })] };
    expect(step(hit, { power: 4 }).power).toBe(3);
    expect(step(hit, { power: 1 }).power).toBe(1);
  });

  it('パワーが上限のときに P を取ると、得点になること', () => {
    const item = { items: [buildItem({ ...player, itemType: 'power' })] };
    expect(step(item, { power: CONFIG.player.maxPower })).toMatchObject({ power: CONFIG.player.maxPower, score: 500 });
    expect(step(item, { power: 2 })).toMatchObject({ power: 3, score: 0 });
  });
  it.each([['shield', 'shieldEndTime'], ['spread', 'spreadTime']] as const)('%s を取っても、テストモードの終わらない効果が短くならないこと', (itemType, key) => {
    const items = [buildItem({ ...player, itemType })];
    expect(step({ items }, { [key]: Infinity })[key]).toBe(Infinity);
    expect(step({ items }, { [key]: NOW + 1 })[key]).toBe(NOW + CONFIG.timing[itemType]);
  });
});
