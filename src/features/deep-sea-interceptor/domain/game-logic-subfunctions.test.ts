import { resolvePlayerInput, updatePlayerPosition } from './player-control';
import { getMovementStrategy, updateBoss5State } from './enemy-update';
import { processBulletEnemyCollisions } from './bullet-enemy-collision';
import { processItemCollection, processPlayerDamage, processGraze } from './player-contact';
import { checkStageProgression } from './stage-progression';
import { entityFactory } from './entity-factory';
import { movementStrategies } from './movement';
import { buildGameState, buildUiState } from '../test-factories';
import { CONFIG, DIFFICULTY_CONFIG } from './constants';

describe('resolvePlayerInput', () => {
  test('キーボード入力が優先されること', () => {
    const keys = { ArrowLeft: true } as Record<string, boolean>;
    const touchInput = { dx: 1, dy: 0 };
    const result = resolvePlayerInput(keys, touchInput);
    expect(result.dx).toBe(-1);
  });

  test('キーボード入力がない場合はタッチ入力にフォールバックすること', () => {
    const keys = {} as Record<string, boolean>;
    const touchInput = { dx: 0.5, dy: -0.3 };
    const result = resolvePlayerInput(keys, touchInput);
    expect(result.dx).toBe(0.5);
    expect(result.dy).toBe(-0.3);
  });

  test('WASD入力も処理されること', () => {
    const keys = { w: true, d: true } as Record<string, boolean>;
    const result = resolvePlayerInput(keys, { dx: 0, dy: 0 });
    expect(result.dx).toBe(1);
    expect(result.dy).toBe(-1);
  });

  test('入力がなければ (0, 0) を返すこと', () => {
    const keys = {} as Record<string, boolean>;
    const result = resolvePlayerInput(keys, { dx: 0, dy: 0 });
    expect(result.dx).toBe(0);
    expect(result.dy).toBe(0);
  });
});

describe('updatePlayerPosition', () => {
  test('移動方向に応じて座標が変化すること', () => {
    const result = updatePlayerPosition({ x: 200, y: 400 }, { dx: 1, dy: 0 }, 4);
    expect(result.x).toBe(204);
    expect(result.y).toBe(400);
  });

  test('左端でクランプされること', () => {
    const result = updatePlayerPosition({ x: 5, y: 400 }, { dx: -1, dy: 0 }, 10);
    expect(result.x).toBe(30);
  });

  test('右端でクランプされること', () => {
    const result = updatePlayerPosition({ x: 775, y: 400 }, { dx: 1, dy: 0 }, 10);
    expect(result.x).toBe(770);
  });

  test('上端でクランプされること', () => {
    const result = updatePlayerPosition({ x: 200, y: 5 }, { dx: 0, dy: -1 }, 10);
    expect(result.y).toBe(30);
  });

  test('下端でクランプされること', () => {
    const result = updatePlayerPosition({ x: 200, y: 910 }, { dx: 0, dy: 1 }, 10);
    expect(result.y).toBe(900);
  });
});

describe('getMovementStrategy', () => {
  test('ボスタイプにはboss戦略を返すこと', () => {
    expect(getMovementStrategy('boss1', 0)).toBe(movementStrategies.boss);
    expect(getMovementStrategy('boss3', 1)).toBe(movementStrategies.boss);
  });

  test('ミッドボスにはboss戦略を返すこと', () => {
    expect(getMovementStrategy('midboss1', 0)).toBe(movementStrategies.boss);
    expect(getMovementStrategy('midboss3', 2)).toBe(movementStrategies.boss);
  });

  test('basic は drift 戦略を返す', () => {
    expect(getMovementStrategy('basic', 0)).toBe(movementStrategies.drift);
  });

  test('fast は weave 戦略を返す', () => {
    expect(getMovementStrategy('fast', 0)).toBe(movementStrategies.weave);
  });

  test('shooter は sine 戦略を返す', () => {
    expect(getMovementStrategy('shooter', 0)).toBe(movementStrategies.sine);
  });

  test('tank は straight 戦略を返す', () => {
    expect(getMovementStrategy('tank', 0)).toBe(movementStrategies.straight);
  });

  test('通常敵の動きは movementPattern に依存しない（型で決定）', () => {
    expect(getMovementStrategy('basic', 0)).toBe(getMovementStrategy('basic', 2));
  });

  test('ENEMY_VISUALS 未定義の通常敵(mine)は movementPattern フォールバック', () => {
    expect(getMovementStrategy('mine', 1)).toBe(movementStrategies.sine);
  });
});

describe('processBulletEnemyCollisions', () => {
  // フレーム時刻の固定値（now は必須引数。時刻に依存しないテストでは決定的な値を渡す）
  const NOW = 1000;

  test('弾と敵が衝突するとスコアが増加すること', () => {
    const bullet = entityFactory.bullet(Math.random, 100, 100);
    const enemy = entityFactory.enemy(Math.random, 'basic', 100, 100);
    const diffConfig = DIFFICULTY_CONFIG['standard'];
    const result = processBulletEnemyCollisions(Math.random, [bullet], [enemy], 0, diffConfig, NOW);
    expect(result.scoreDelta).toBeGreaterThan(0);
    expect(result.audioEvents).toContainEqual({ name: 'destroy' });
  });

  test('コンボが加算されること', () => {
    const bullet = entityFactory.bullet(Math.random, 100, 100);
    const enemy = entityFactory.enemy(Math.random, 'basic', 100, 100);
    const diffConfig = DIFFICULTY_CONFIG['standard'];
    const result = processBulletEnemyCollisions(Math.random, [bullet], [enemy], 0, diffConfig, NOW);
    expect(result.comboState.combo).toBe(1);
    expect(result.comboState.maxCombo).toBe(1);
  });

  test('ボス撃破で bossDefeated が true になること', () => {
    const boss = entityFactory.enemy(Math.random, 'boss1', 100, 100, 1);
    boss.hp = 1;
    const bullet = entityFactory.bullet(Math.random, 100, 100, { damage: 10 });
    const diffConfig = DIFFICULTY_CONFIG['standard'];
    const result = processBulletEnemyCollisions(Math.random, [bullet], [boss], 0, diffConfig, NOW);
    expect(result.bossDefeated).toBe(true);
    expect(result.screenShake).toBe(500);
    expect(result.screenFlash).toBe(200);
  });

  test('貫通弾は衝突後も残ること', () => {
    const bullet = entityFactory.bullet(Math.random, 100, 100, { piercing: true, damage: 10 });
    const enemy = entityFactory.enemy(Math.random, 'basic', 100, 100);
    const diffConfig = DIFFICULTY_CONFIG['standard'];
    const result = processBulletEnemyCollisions(Math.random, [bullet], [enemy], 0, diffConfig, NOW);
    expect(result.bullets.some(b => b.piercing)).toBe(true);
  });

  test('ミッドボス撃破で確定アイテムドロップすること', () => {
    const midboss = entityFactory.enemy(Math.random, 'midboss1', 100, 100, 1);
    midboss.hp = 1;
    const bullet = entityFactory.bullet(Math.random, 100, 100, { damage: 100 });
    const diffConfig = DIFFICULTY_CONFIG['standard'];
    const result = processBulletEnemyCollisions(Math.random, [bullet], [midboss], 0, diffConfig, NOW);
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.screenShake).toBe(200);
  });

  test('通常敵を撃破するとパーティクルバーストが発生する', () => {
    // basic は hp1。damage1 の弾で撃破される
    const bullet = entityFactory.bullet(Math.random, 100, 100);
    const enemy = entityFactory.enemy(Math.random, 'basic', 100, 100);
    const diffConfig = DIFFICULTY_CONFIG['standard'];
    const result = processBulletEnemyCollisions(Math.random, [bullet], [enemy], 0, diffConfig, NOW);
    expect(result.enemies).toHaveLength(0); // 撃破された
    expect(result.particles.length).toBeGreaterThanOrEqual(6); // バースト発生
  });

  test('撃破に至らないヒットではバーストを出さない', () => {
    // tank は hp5。damage1 では撃破されない
    const bullet = entityFactory.bullet(Math.random, 100, 100);
    const enemy = entityFactory.enemy(Math.random, 'tank', 100, 100);
    const diffConfig = DIFFICULTY_CONFIG['standard'];
    const result = processBulletEnemyCollisions(Math.random, [bullet], [enemy], 0, diffConfig, NOW);
    expect(result.enemies).toHaveLength(1); // 生存
    expect(result.particles).toHaveLength(0); // バーストなし
  });

  test('撃破に至らないヒットで弾のダメージ分だけHPが減ること', () => {
    const bullet = entityFactory.bullet(Math.random, 100, 100, { damage: 3 });
    const enemy = entityFactory.enemy(Math.random, 'tank', 100, 100); // hp5
    const result = processBulletEnemyCollisions(Math.random, [bullet], [enemy], 0, DIFFICULTY_CONFIG['standard'], NOW);
    expect(result.enemies[0].hp).toBe(2);
  });

  test('渡した敵のHPは書き換えないこと', () => {
    const bullet = entityFactory.bullet(Math.random, 100, 100, { damage: 3 });
    const enemy = entityFactory.enemy(Math.random, 'tank', 100, 100); // hp5
    processBulletEnemyCollisions(Math.random, [bullet], [enemy], 0, DIFFICULTY_CONFIG['standard'], NOW);
    expect(enemy.hp).toBe(5);
  });

  test('撃破に至らない被弾で生存敵の lastHitAt が now に更新される', () => {
    const bullet = entityFactory.bullet(Math.random, 100, 100);
    const enemy = entityFactory.enemy(Math.random, 'tank', 100, 100); // hp5、damage1 では生存
    const diffConfig = DIFFICULTY_CONFIG['standard'];
    const now = 12345;
    const result = processBulletEnemyCollisions(Math.random, [bullet], [enemy], 0, diffConfig, now);
    expect(result.enemies).toHaveLength(1);
    expect(result.enemies[0].lastHitAt).toBe(now);
  });

  test('被弾していない敵の lastHitAt は据え置き', () => {
    const bullet = entityFactory.bullet(Math.random, 9999, 9999); // 遠方でヒットしない
    const enemy = entityFactory.enemy(Math.random, 'tank', 100, 100);
    const diffConfig = DIFFICULTY_CONFIG['standard'];
    const result = processBulletEnemyCollisions(Math.random, [bullet], [enemy], 0, diffConfig, 12345);
    expect(result.enemies[0].lastHitAt).toBe(0); // ファクトリ初期値
  });
});

describe('processItemCollection', () => {
  test('パワーは上限を超えないこと', () => {
    const item = entityFactory.item(Math.random, 100, 100, 'power');
    const ui = buildUiState({ power: CONFIG.player.maxPower });
    const result = processItemCollection({ x: 100, y: 100 }, [item], ui, [], 1000);
    expect(result.uiChanges.power).toBe(CONFIG.player.maxPower);
  });

  test('パワーアイテムでpower増加すること', () => {
    const player = { x: 100, y: 100 };
    const item = entityFactory.item(Math.random, 100, 100, 'power');
    const enemies: ReturnType<typeof entityFactory.enemy>[] = [];
    const result = processItemCollection(player, [item], buildUiState(), enemies, Date.now());
    expect(result.uiChanges.power).toBe(2);
    expect(result.audioEvents).toContainEqual({ name: 'item' });
  });

  test('シールドアイテムでshieldEndTime設定されること', () => {
    const player = { x: 100, y: 100 };
    const item = entityFactory.item(Math.random, 100, 100, 'shield');
    const enemies: ReturnType<typeof entityFactory.enemy>[] = [];
    const now = Date.now();
    const result = processItemCollection(player, [item], buildUiState(), enemies, now);
    expect(result.uiChanges.shieldEndTime).toBe(now + 8000);
  });

  test('ボムアイテムでボス以外の敵が全滅すること', () => {
    const player = { x: 100, y: 100 };
    const item = entityFactory.item(Math.random, 100, 100, 'bomb');
    const enemies = [
      entityFactory.enemy(Math.random, 'basic', 200, 200),
      entityFactory.enemy(Math.random, 'boss1', 200, 100, 1),
    ];
    const result = processItemCollection(player, [item], buildUiState(), enemies, Date.now());
    // 通常敵のHPは0になるが、ボスは無傷
    const basicEnemy = result.enemies.find(e => e.enemyType === 'basic');
    const bossEnemy = result.enemies.find(e => e.enemyType === 'boss1');
    expect(basicEnemy!.hp).toBe(0);
    expect(bossEnemy!.hp).toBeGreaterThan(0);
  });

  test('ライフアイテムでlives増加すること', () => {
    const player = { x: 100, y: 100 };
    const item = entityFactory.item(Math.random, 100, 100, 'life');
    const enemies: ReturnType<typeof entityFactory.enemy>[] = [];
    const result = processItemCollection(player, [item], buildUiState({ lives: 2 }), enemies, Date.now());
    expect(result.uiChanges.lives).toBe(3);
  });

  test('テストモード時、ライフアイテム取得でライフが maxLives にクランプされないこと', () => {
    const player = { x: 100, y: 100 };
    const item = entityFactory.item(Math.random, 100, 100, 'life');
    const enemies: ReturnType<typeof entityFactory.enemy>[] = [];
    const result = processItemCollection(player, [item], buildUiState({ lives: 99, testMode: true }), enemies, Date.now());
    expect(result.uiChanges.lives).toBe(100);
  });

  test('通常モード時、ライフアイテム取得でライフが maxLives にクランプされること', () => {
    const player = { x: 100, y: 100 };
    const item = entityFactory.item(Math.random, 100, 100, 'life');
    const enemies: ReturnType<typeof entityFactory.enemy>[] = [];
    const result = processItemCollection(player, [item], buildUiState({ lives: 4 }), enemies, Date.now());
    expect(result.uiChanges.lives).toBe(5);
  });

  test('スピードアイテムでspeedLevel増加すること', () => {
    const player = { x: 100, y: 100 };
    const item = entityFactory.item(Math.random, 100, 100, 'speed');
    const enemies: ReturnType<typeof entityFactory.enemy>[] = [];
    const result = processItemCollection(player, [item], buildUiState(), enemies, Date.now());
    expect(result.uiChanges.speedLevel).toBe(1);
  });

  test('収集されなかったアイテムは残ること', () => {
    const player = { x: 100, y: 100 };
    const farItem = entityFactory.item(Math.random, 300, 300, 'power');
    const enemies: ReturnType<typeof entityFactory.enemy>[] = [];
    const result = processItemCollection(player, [farItem], buildUiState(), enemies, Date.now());
    expect(result.remainingItems).toHaveLength(1);
  });
});

describe('processPlayerDamage', () => {
  test('敵と衝突してライフが減ること', () => {
    const player = { x: 100, y: 100 };
    const enemy = entityFactory.enemy(Math.random, 'basic', 100, 100);
    const result = processPlayerDamage(player, [enemy], [], {
      invincible: false,
      invincibleEndTime: 0,
      shieldEndTime: 0,
      lives: 3,
      combo: 5,
    }, Date.now());
    expect(result.hit).toBe(true);
    expect(result.livesLost).toBe(1);
    expect(result.comboReset).toBe(true);
  });

  test('無敵中はダメージを受けないこと', () => {
    const player = { x: 100, y: 100 };
    const enemy = entityFactory.enemy(Math.random, 'basic', 100, 100);
    const now = Date.now();
    const result = processPlayerDamage(player, [enemy], [], {
      invincible: true,
      invincibleEndTime: now + 5000,
      shieldEndTime: 0,
      lives: 3,
      combo: 0,
    }, now);
    expect(result.hit).toBe(false);
  });

  test('シールド中はダメージを受けないこと', () => {
    const player = { x: 100, y: 100 };
    const enemy = entityFactory.enemy(Math.random, 'basic', 100, 100);
    const now = Date.now();
    const result = processPlayerDamage(player, [enemy], [], {
      invincible: false,
      invincibleEndTime: 0,
      shieldEndTime: now + 5000,
      lives: 3,
      combo: 0,
    }, now);
    expect(result.hit).toBe(false);
  });

  test('ライフ0でゲームオーバーイベントが発生すること', () => {
    const player = { x: 100, y: 100 };
    const enemy = entityFactory.enemy(Math.random, 'basic', 100, 100);
    const result = processPlayerDamage(player, [enemy], [], {
      invincible: false,
      invincibleEndTime: 0,
      shieldEndTime: 0,
      lives: 1,
      combo: 0,
    }, Date.now());
    expect(result.event).toBe('gameover');
  });

  test('敵弾との衝突でもダメージを受けること', () => {
    const player = { x: 100, y: 100 };
    const enemyBullet = entityFactory.enemyBullet(Math.random, 100, 100, { x: 0, y: 1 });
    const result = processPlayerDamage(player, [], [enemyBullet], {
      invincible: false,
      invincibleEndTime: 0,
      shieldEndTime: 0,
      lives: 3,
      combo: 0,
    }, Date.now());
    expect(result.hit).toBe(true);
  });
});

describe('processGraze', () => {
  test('グレイズ範囲内でスコアが加算されること', () => {
    const player = { x: 100, y: 100 };
    // グレイズ範囲: 衝突半径(16+4=20)の外側、グレイズ半径(16+16=32)の内側
    // distance = 25 → hitRadius=20, grazeRadius=32 → グレイズ成功
    const enemyBullet = entityFactory.enemyBullet(Math.random, 125, 100, { x: 0, y: 1 });
    const grazedIds = new Set<number>();
    const now = Date.now();
    const result = processGraze(player, [enemyBullet], grazedIds, 0, buildUiState(), now);
    expect(result.grazeCount).toBe(1);
    expect(result.scoreDelta).toBeGreaterThan(0);
    expect(result.audioEvents).toContainEqual({ name: 'graze' });
  });

  test('既にグレイズ済みの弾は無視されること', () => {
    const player = { x: 100, y: 100 };
    const enemyBullet = entityFactory.enemyBullet(Math.random, 125, 100, { x: 0, y: 1 });
    const grazedIds = new Set<number>([enemyBullet.id]);
    const now = Date.now();
    const result = processGraze(player, [enemyBullet], grazedIds, 0, buildUiState(), now);
    expect(result.grazeCount).toBe(0);
  });
});

describe('checkStageProgression', () => {
  test('ステージ1〜4のボス撃破でステージが進行すること', () => {
    const now = Date.now();
    const result = checkStageProgression(true, now - 3000, 2, 5000, 10, 5, now);
    expect(result.event).toBe('stageCleared');
    expect(result.nextStage).toBe(3);
    expect(result.bonus).toBeGreaterThan(0);
  });

  test('ステージ5のボス撃破でエンディングイベントが発生すること', () => {
    const now = Date.now();
    const result = checkStageProgression(true, now - 3000, 5, 20000, 30, 10, now);
    expect(result.event).toBe('ending');
  });

  test('ボス未撃破ではイベントなしであること', () => {
    const now = Date.now();
    const result = checkStageProgression(false, 0, 1, 1000, 0, 0, now);
    expect(result.event).toBe('none');
  });

  test('ボス撃破後2秒以内はイベントなしであること', () => {
    const now = Date.now();
    const result = checkStageProgression(true, now - 500, 1, 1000, 0, 0, now);
    expect(result.event).toBe('none');
  });
});

describe('updateBoss5State', () => {
  test('フェーズ1で閉鎖時間経過後に外殻が開くこと', () => {
    const enemy = entityFactory.enemy(Math.random, 'boss5', 400, 180, 5);
    enemy.bossPhase = 1;
    enemy.shellOpen = false;
    enemy.shellToggleTime = 0;
    const gd = buildGameState();
    const ui = buildUiState({ stage: 5 });
    // 4001ms 経過 → 閉鎖時間(4000ms)を超過
    updateBoss5State(Math.random, enemy, gd, 4001, ui, []);
    expect(enemy.shellOpen).toBe(true);
  });

  test('フェーズ1で開放時間経過後に外殻が閉じること', () => {
    const enemy = entityFactory.enemy(Math.random, 'boss5', 400, 180, 5);
    enemy.bossPhase = 1;
    enemy.shellOpen = true;
    enemy.shellToggleTime = 1000;
    const gd = buildGameState();
    const ui = buildUiState({ stage: 5 });
    // 1000+1201=2201ms → 開放時間(1200ms)を超過
    updateBoss5State(Math.random, enemy, gd, 2201, ui, []);
    expect(enemy.shellOpen).toBe(false);
  });

  test('フェーズ1で閉鎖時間内は外殻が閉じたままであること', () => {
    const enemy = entityFactory.enemy(Math.random, 'boss5', 400, 180, 5);
    enemy.bossPhase = 1;
    enemy.shellOpen = false;
    enemy.shellToggleTime = 0;
    const gd = buildGameState();
    const ui = buildUiState({ stage: 5 });
    // 2000ms → 閉鎖時間(4000ms)未満
    updateBoss5State(Math.random, enemy, gd, 2000, ui, []);
    expect(enemy.shellOpen).toBe(false);
  });

  test('フェーズ2で雑魚が召喚されること', () => {
    const enemy = entityFactory.enemy(Math.random, 'boss5', 400, 180, 5);
    enemy.bossPhase = 2;
    enemy.lastSummonTime = 0;
    const gd = buildGameState();
    const ui = buildUiState({ stage: 5 });
    const summoned: ReturnType<typeof entityFactory.enemy>[] = [];
    updateBoss5State(Math.random, enemy, gd, 10001, ui, summoned);
    expect(summoned.length).toBe(4);
  });

  test('フェーズ3でHP依存の攻撃間隔短縮が適用されること', () => {
    const enemy = entityFactory.enemy(Math.random, 'boss5', 400, 180, 5);
    enemy.bossPhase = 3;
    enemy.hp = 50;
    enemy.maxHp = 225;
    const gd = buildGameState();
    const ui = buildUiState({ stage: 5 });
    updateBoss5State(Math.random, enemy, gd, 1000, ui, []);
    expect(enemy.fireRate).toBeLessThan(500);
    expect(enemy.fireRate).toBeGreaterThanOrEqual(200);
  });
});
