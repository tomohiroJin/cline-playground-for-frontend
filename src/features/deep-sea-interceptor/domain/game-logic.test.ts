import { createInitialGameState, createInitialUiState } from './initial-state';
import { updateFrame } from './game-logic';
import { entityFactory } from './entity-factory';

describe('createInitialGameState', () => {
  test('初期ゲーム状態を正しく生成すること', () => {
    const state = createInitialGameState();
    expect(state.player.x).toBe(400);
    expect(state.player.y).toBe(840);
    expect(state.bullets).toHaveLength(0);
    expect(state.enemies).toHaveLength(0);
    expect(state.charging).toBe(false);
    expect(state.bossDefeated).toBe(false);
    expect(state.invincible).toBe(false);
  });

  test('初期の入力は移動・キー押下・チャージのいずれも無いこと', () => {
    const state = createInitialGameState();
    expect(state.input).toEqual({ dx: 0, dy: 0 });
    expect(state.keys).toEqual({});
    expect(state.charging).toBe(false);
    expect(state.chargeLevel).toBe(0);
  });
});

describe('createInitialUiState', () => {
  test('初期UI状態を正しく生成すること', () => {
    const state = createInitialUiState(5000);
    expect(state.stage).toBe(1);
    expect(state.score).toBe(0);
    expect(state.lives).toBe(3);
    expect(state.highScore).toBe(5000);
    expect(state.power).toBe(1);
  });

  test('ハイスコアのデフォルト値は0であること', () => {
    const state = createInitialUiState();
    expect(state.highScore).toBe(0);
  });
});

describe('updateFrame', () => {
  const mockAudioPlay = jest.fn();

  beforeEach(() => {
    mockAudioPlay.mockClear();
  });

  test('プレイヤー移動が正しく行われること', () => {
    const gd = createInitialGameState();
    gd.keys['ArrowRight'] = true;
    const ui = createInitialUiState();
    const now = Date.now();

    updateFrame(Math.random, gd, ui, now, mockAudioPlay);

    expect(gd.player.x).toBeGreaterThan(400);
  });

  test('コンボが途切れても最大コンボの記録が残ること', () => {
    const now = 100000;
    const gd = createInitialGameState();
    gd.combo = 10;
    gd.maxCombo = 10;
    gd.comboTimer = now;
    const ui = createInitialUiState();

    // コンボの制限時間を十分に過ぎたフレームで途切れ、次のフレームでも記録が残る
    const broken = updateFrame(Math.random, gd, ui, now + 60000, mockAudioPlay);
    const next = updateFrame(Math.random, gd, broken.uiState, now + 60016, mockAudioPlay);

    expect(gd.combo).toBe(0);
    expect(gd.maxCombo).toBe(10);
    expect(next.uiState.maxCombo).toBe(10);
  });

  test('プレイヤーが画面端を超えないこと', () => {
    const gd = createInitialGameState();
    gd.player.x = 5;
    gd.keys['ArrowLeft'] = true;
    const ui = createInitialUiState();

    updateFrame(Math.random, gd, ui, Date.now(), mockAudioPlay);

    expect(gd.player.x).toBeGreaterThanOrEqual(30);
  });

  test('弾が画面外に出たら除去されること', () => {
    const gd = createInitialGameState();
    gd.bullets.push(entityFactory.bullet(Math.random, 200, -30));
    const ui = createInitialUiState();

    updateFrame(Math.random, gd, ui, Date.now(), mockAudioPlay);

    expect(gd.bullets).toHaveLength(0);
  });

  test('弾が敵に命中したらスコアが増加すること', () => {
    const gd = createInitialGameState();
    const bullet = entityFactory.bullet(Math.random, 100, 100);
    const enemy = entityFactory.enemy(Math.random, 'basic', 100, 100);
    gd.bullets.push(bullet);
    gd.enemies.push(enemy);
    const ui = createInitialUiState();

    const result = updateFrame(Math.random, gd, ui, Date.now(), mockAudioPlay);

    // コンボ倍率適用: combo=1, multiplier=1.1, floor(100*1.1)=110
    expect(result.uiState.score).toBe(110);
    expect(mockAudioPlay).toHaveBeenCalledWith('destroy');
  });

  test('ライフが0になったらゲームオーバーイベントが発生すること', () => {
    const gd = createInitialGameState();
    const enemy = entityFactory.enemy(Math.random, 'basic', gd.player.x, gd.player.y);
    gd.enemies.push(enemy);
    const ui = createInitialUiState();
    ui.lives = 1;

    const result = updateFrame(Math.random, gd, ui, Date.now(), mockAudioPlay);

    expect(result.event).toBe('gameover');
    expect(result.uiState.lives).toBe(0);
  });

  test('被弾時にシールドがあれば無効であること', () => {
    const gd = createInitialGameState();
    const enemy = entityFactory.enemy(Math.random, 'basic', gd.player.x, gd.player.y);
    gd.enemies.push(enemy);
    const ui = createInitialUiState();
    ui.shieldEndTime = Date.now() + 10000;

    const result = updateFrame(Math.random, gd, ui, Date.now(), mockAudioPlay);

    expect(result.uiState.lives).toBe(3);
    expect(result.event).toBe('none');
  });

  test('無敵時間中はダメージを受けないこと', () => {
    const gd = createInitialGameState();
    gd.invincible = true;
    gd.invincibleEndTime = Date.now() + 10000;
    const enemy = entityFactory.enemy(Math.random, 'basic', gd.player.x, gd.player.y);
    gd.enemies.push(enemy);
    const ui = createInitialUiState();

    const result = updateFrame(Math.random, gd, ui, Date.now(), mockAudioPlay);

    expect(result.uiState.lives).toBe(3);
  });

  test('ボス撃破後にステージが進行すること', () => {
    const gd = createInitialGameState();
    gd.bossDefeated = true;
    gd.bossDefeatedTime = Date.now() - 3000;
    const ui = createInitialUiState();
    ui.stage = 1;

    const result = updateFrame(Math.random, gd, ui, Date.now(), mockAudioPlay);

    expect(result.event).toBe('stageCleared');
    expect(result.uiState.stage).toBe(2);
  });

  test('ステージをクリアしたフレームで、クリアの音を1回だけ鳴らすこと', () => {
    const gd = createInitialGameState();
    gd.bossDefeated = true;
    gd.bossDefeatedTime = Date.now() - 3000;
    const clearSounds = () => mockAudioPlay.mock.calls.filter(([name]) => name === 'stageClear').length;

    const cleared = updateFrame(Math.random, gd, createInitialUiState(), Date.now(), mockAudioPlay);
    expect(clearSounds()).toBe(1);

    updateFrame(Math.random, gd, cleared.uiState, Date.now(), mockAudioPlay);
    expect(clearSounds()).toBe(1);
  });

  test('最終ステージのボス撃破でエンディングイベントが発生すること', () => {
    const gd = createInitialGameState();
    gd.bossDefeated = true;
    gd.bossDefeatedTime = Date.now() - 3000;
    const ui = createInitialUiState();
    ui.stage = 5;

    const result = updateFrame(Math.random, gd, ui, Date.now(), mockAudioPlay);

    expect(result.event).toBe('ending');
  });
});
