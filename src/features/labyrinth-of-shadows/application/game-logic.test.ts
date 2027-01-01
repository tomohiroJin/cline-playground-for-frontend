import { createGameLogic } from './game-logic';
import { gameStateFactory } from './entity-factory';
import type { Enemy, GameState } from '../domain/types';
import { GAME_BALANCE } from '../domain/constants';
import { mazeService } from '../domain/services/maze-service';
import { createAudioPortStub } from '../test-helpers/audio-port-stub';
import { GameStateBuilder } from '../test-helpers/game-state-builder';

const audioPort = createAudioPortStub();
const gameLogic = createGameLogic(audioPort);

describe('labyrinth-of-shadows/game-logic', () => {
  let state: GameState;

  beforeEach(() => {
    jest.clearAllMocks();
    state = gameStateFactory.create('EASY', [], 'quiet');
    // 始めの案内が消えた後の状態にする
    state.msgTimer = 0;
  });

  describe('updateHiding', () => {
    beforeEach(() => {
      state.hideSpots = [{ x: state.player.x, y: state.player.y }];
    });

    test('隠れ場所の外では隠れられず、理由が画面に出る', () => {
      state.hideSpots = [];
      gameLogic.updateHiding(state, true, 16);
      expect(state.hiding).toBe(false);
      expect(state.msg).toContain('ここでは隠れられない');
    });

    test('初めて隠れ場所に入ったときだけ、隠れ方を案内する', () => {
      gameLogic.updateHiding(state, false, 16);
      expect(state.msg).toContain('隠れられる');
      state.msg = null;
      gameLogic.updateHiding(state, false, 16);
      expect(state.msg).toBeNull();
    });

    test('隠れる要求でエネルギーがある場合、隠れ状態になる', () => {
      gameLogic.updateHiding(state, true, 16);
      expect(state.hiding).toBe(true);
    });

    test('隠れる要求なしの場合、隠れ状態が解除される', () => {
      state.hiding = true;
      gameLogic.updateHiding(state, false, 16);
      expect(state.hiding).toBe(false);
    });

    test('隠れている間エネルギーが減少する', () => {
      const initialEnergy = state.energy;
      gameLogic.updateHiding(state, true, 100);
      expect(state.energy).toBeLessThan(initialEnergy);
    });

    test('隠れていない間エネルギーが回復する', () => {
      state.energy = 50;
      gameLogic.updateHiding(state, false, 100);
      expect(state.energy).toBeGreaterThan(50);
    });
  });

  describe('updateSprinting', () => {
    test('ダッシュ要求でスタミナがある場合、ダッシュ状態になる', () => {
      gameLogic.updateSprinting(state, true, 16);
      expect(state.sprinting).toBe(true);
    });

    test('隠れている間はダッシュできない', () => {
      state.hiding = true;
      gameLogic.updateSprinting(state, true, 16);
      expect(state.sprinting).toBe(false);
    });

    test('スタミナが低い場合はダッシュできない', () => {
      state.player.stamina = 3;
      gameLogic.updateSprinting(state, true, 16);
      expect(state.sprinting).toBe(false);
    });
  });

  describe('updatePlayer', () => {
    test('隠れている間は移動しない', () => {
      state.hiding = true;
      const moved = gameLogic.updatePlayer(
        state,
        { left: false, right: false, forward: true, backward: false },
        16
      );
      expect(moved).toBe(false);
    });

    test('前進入力で移動する', () => {
      const initialX = state.player.x;
      const initialY = state.player.y;
      gameLogic.updatePlayer(
        state,
        { left: false, right: false, forward: true, backward: false },
        16
      );
      // 角度0の場合、x方向に移動する
      const dx = state.player.x - initialX;
      const dy = state.player.y - initialY;
      expect(dx !== 0 || dy !== 0).toBe(true);
    });

    test('ストレイフ右で進行方向の右（角度+90°）へ横移動し、向きは変わらない', () => {
      state.player.angle = 0; // +x を向く → 右は +y 方向
      const initialAngle = state.player.angle;
      const initialY = state.player.y;
      const moved = gameLogic.updatePlayer(
        state,
        { left: false, right: false, forward: false, backward: false, strafeRight: true },
        16
      );
      expect(moved).toBe(true);
      expect(state.player.y).toBeGreaterThan(initialY);
      expect(state.player.angle).toBe(initialAngle);
    });

    test('ストレイフ左で進行方向の左（角度-90°）へ横移動する', () => {
      state.player.angle = 0; // +x を向く → 左は -y 方向
      const initialY = state.player.y;
      gameLogic.updatePlayer(
        state,
        { left: false, right: false, forward: false, backward: false, strafeLeft: true },
        16
      );
      expect(state.player.y).toBeLessThan(initialY);
    });

    test('ストレイフ左右同時押しは相殺されて移動しない', () => {
      state.player.angle = 0;
      const initialX = state.player.x;
      const initialY = state.player.y;
      gameLogic.updatePlayer(
        state,
        {
          left: false, right: false, forward: false, backward: false,
          strafeLeft: true, strafeRight: true,
        },
        16
      );
      expect(state.player.x).toBe(initialX);
      expect(state.player.y).toBe(initialY);
    });
  });

  describe('updateExplored', () => {
    test('プレイヤー周辺のセルが探索済みになる', () => {
      state.explored = {};
      gameLogic.updateExplored(state);
      const px = Math.floor(state.player.x);
      const py = Math.floor(state.player.y);
      expect(state.explored[`${px},${py}`]).toBe(true);
    });
  });

  describe('checkExit', () => {
    test('出口から遠い場合はnullを返す', () => {
      const result = gameLogic.checkExit(state);
      expect(result).toBeNull();
    });
  });

  describe('updateEnemies', () => {
    test('最も近い敵の距離・最寄り敵・alerts を含む結果を返す', () => {
      const result = gameLogic.updateEnemies(state, 16);
      expect(typeof result.closest).toBe('number');
      expect(Array.isArray(result.alerts)).toBe(true);
    });
  });

  describe('updateItems（罠の回避）', () => {
    test('罠は壁に寄れば（中心から0.3ずれれば）踏まずに通過できる', () => {
      // Arrange: 罠をプレイヤーの現在セルに配置し、プレイヤーはセル中心から 0.3 ずらす
      const px = Math.floor(state.player.x);
      const py = Math.floor(state.player.y);
      state.items = [{ x: px, y: py, type: 'trap', got: false }];
      state.player.x = px + 0.5 + 0.3;
      state.player.y = py + 0.5;
      const initialTime = state.time;

      // Act
      gameLogic.updateItems(state);

      // Assert: 罠は発動しない
      expect(state.items[0].got).toBe(false);
      expect(state.time).toBe(initialTime);
    });

    test('鍵は壁に寄っていても（中心から0.3ずれても）取得できる', () => {
      const px = Math.floor(state.player.x);
      const py = Math.floor(state.player.y);
      state.items = [{ x: px, y: py, type: 'key', got: false }];
      state.player.x = px + 0.5 + 0.3;
      state.player.y = py + 0.5;

      gameLogic.updateItems(state);

      expect(state.items[0].got).toBe(true);
    });
  });

  describe('updateItems（新アイテム）', () => {
    test('回復薬でライフが回復する', () => {
      // Arrange: ビルダーで回復薬を確実に配置
      const testState = GameStateBuilder.create()
        .withLives(2, 5)
        .withItem('heal', 1, 1)
        .withPlayer({ x: 1.5, y: 1.5 })
        .build();

      // Act
      gameLogic.updateItems(testState);

      // Assert
      expect(testState.lives).toBe(3);
    });

    test('ライフ満タン時の回復薬はスコアボーナス', () => {
      // Arrange: ライフ満タンで回復薬を配置
      const testState = GameStateBuilder.create()
        .withLives(5, 5)
        .withScore(0)
        .withItem('heal', 1, 1)
        .withPlayer({ x: 1.5, y: 1.5 })
        .build();

      // Act
      gameLogic.updateItems(testState);

      // Assert
      expect(testState.score).toBe(50);
    });

    test('加速は手に持つだけで、即時には発動しない', () => {
      // Arrange: 加速アイテムを確実に配置
      const testState = GameStateBuilder.create()
        .withItem('speed', 1, 1)
        .withPlayer({ x: 1.5, y: 1.5 })
        .build();

      // Act
      gameLogic.updateItems(testState);

      // Assert
      expect(testState.tool).toBe('speed');
      expect(testState.speedBoost).toBe(0);
      expect(testState.items[0].got).toBe(true);
    });

    test('道具を持っていれば、次の道具はフィールドに残る', () => {
      // Arrange: 加速アイテムを確実に配置し、手をふさいでおく
      const testState = GameStateBuilder.create()
        .withItem('speed', 1, 1)
        .withPlayer({ x: 1.5, y: 1.5 })
        .build();
      testState.tool = 'bell';

      // Act
      gameLogic.updateItems(testState);

      // Assert
      expect(testState.tool).toBe('bell');
      expect(testState.items[0].got).toBe(false);
    });

    test('地図アイテムで周囲が探索済みになる', () => {
      // Arrange: 地図アイテムを確実に配置
      const testState = GameStateBuilder.create()
        .withItem('map', 3, 3)
        .withPlayer({ x: 3.5, y: 3.5 })
        .withEmptyExplored()
        .build();

      // Act
      gameLogic.updateItems(testState);

      // Assert: 中心セルが探索済みになる
      expect(testState.explored['3,3']).toBe(true);
    });

    test('地図取得で敵表示タイマーが5秒セットされる', () => {
      // Arrange: プレイヤーの目の前に地図アイテムを配置
      const testState = GameStateBuilder.create()
        .withPlayer({ x: 1.5, y: 1.5 })
        .withItem('map', 1, 1)
        .build();

      // Act
      gameLogic.updateItems(testState);

      // Assert: 敵表示タイマーが5秒（5000ms）でセットされる
      expect(testState.enemyRevealTimer).toBe(5000);
    });

    test('小石を拾うと所持数が増える', () => {
      // Arrange: 満杯未満の所持数で小石を配置
      const testState = GameStateBuilder.create()
        .withStones(3)
        .withItem('stone', 1, 1)
        .withPlayer({ x: 1.5, y: 1.5 })
        .build();

      // Act
      gameLogic.updateItems(testState);

      // Assert
      expect(testState.stones).toBe(4);
      expect(testState.items[0].got).toBe(true);
    });

    test('所持数が MAX_COUNT のとき小石は拾わない', () => {
      // Arrange: 所持数を上限にして小石を配置
      const testState = GameStateBuilder.create()
        .withStones(GAME_BALANCE.stone.MAX_COUNT)
        .withItem('stone', 1, 1)
        .withPlayer({ x: 1.5, y: 1.5 })
        .build();

      // Act
      gameLogic.updateItems(testState);

      // Assert: フィールドに残り、所持数も変化しない
      expect(testState.items[0].got).toBe(false);
      expect(testState.stones).toBe(GAME_BALANCE.stone.MAX_COUNT);
    });
  });

  describe('updateItems（罠=騒音罠）', () => {
    test('罠を踏んでも時間は減らない（騒音罠化）', () => {
      const testState = GameStateBuilder.create()
        .withItem('trap', 1, 1)
        .withPlayer({ x: 1.5, y: 1.5 })
        .build();
      const before = testState.time;

      gameLogic.updateItems(testState);

      expect(testState.time).toBe(before);
      expect(testState.combo).toBe(0); // コンボリセットは維持
    });

    test('罠を踏むと半径8の騒音源を返す', () => {
      const testState = GameStateBuilder.create()
        .withItem('trap', 1, 1)
        .withPlayer({ x: 1.5, y: 1.5 })
        .build();

      const noise = gameLogic.updateItems(testState);

      expect(noise).toEqual({ x: 1.5, y: 1.5, radius: 8 });
    });

    test('中身が道具の箱は、罠にならず手に入る', () => {
      const testState = GameStateBuilder.create().withItem('trap', 1, 1).withPlayer({ x: 1.5, y: 1.5 }).build();
      testState.items[0].content = 'ward';
      expect(gameLogic.updateItems(testState)).toBeUndefined();
      expect(testState.tool).toBe('ward');
    });

    test('手がふさがっていれば、箱の道具はその場に残り、使った後に拾える', () => {
      const testState = GameStateBuilder.create().withItem('trap', 1, 1).withPlayer({ x: 1.5, y: 1.5 }).build();
      Object.assign(testState, { tool: 'bell' });
      testState.items[0].content = 'candle';
      gameLogic.updateItems(testState);
      expect(testState.items[0]).toMatchObject({ type: 'candle', got: false });
      testState.tool = undefined;
      gameLogic.updateItems(testState);
      expect(testState.tool).toBe('candle');
    });

    test('罠以外のアイテムでは騒音源を返さない', () => {
      const testState = GameStateBuilder.create()
        .withItem('key', 1, 1)
        .withPlayer({ x: 1.5, y: 1.5 })
        .build();

      expect(gameLogic.updateItems(testState)).toBeUndefined();
    });
  });

  describe('revealMap', () => {
    test('指定半径内のセルを探索済みにする', () => {
      state.explored = {};
      gameLogic.revealMap(state, 5, 5);
      expect(state.explored['5,5']).toBe(true);
      expect(state.explored['4,5']).toBe(true);
      expect(state.explored['6,5']).toBe(true);
    });
  });

  describe('敵タイプ別AI', () => {
    test('徘徊型（wanderer）はプレイヤーを追跡しない', () => {
      // Arrange: ビルダーで wanderer を確実に配置
      const testState = GameStateBuilder.create()
        .withEnemy('wanderer', {
          x: 2.5,
          y: 1.5,
          active: true,
        })
        .build();
      const wanderer = testState.enemies[0];

      // Act
      gameLogic.updateEnemyWithStrategy(testState, wanderer, 16);

      // Assert: lastSeenX は更新されない（追跡しない）
      expect(wanderer.lastSeenX).toBe(-1);
      expect(typeof wanderer.dir).toBe('number');
    });

    test('追跡型（chaser）はプレイヤーの方向を記憶する', () => {
      // Arrange: ビルダーで chaser を確実にプレイヤーの近くに、かつプレイヤー方向を向けて配置
      // (状態機械化により発見には視野角内である必要があるため dir をプレイヤー方向に合わせる)
      const testState = GameStateBuilder.create()
        .withEnemy('chaser', {
          x: 3.5,
          y: 1.5,
          dir: Math.PI, // プレイヤー(1.5,1.5)は -x 方向
          active: true,
        })
        .build();
      const chaser = testState.enemies[0];

      // Act
      gameLogic.updateEnemyWithStrategy(testState, chaser, 16);

      // Assert: lastSeenX が更新される
      expect(chaser.lastSeenX).toBeGreaterThan(0);
    });

    test('テレポート型（teleporter）のクールダウンが減少する', () => {
      // Arrange: ビルダーで teleporter を確実に配置
      const testState = GameStateBuilder.create()
        .withEnemy('teleporter', {
          x: 5.5,
          y: 5.5,
          active: true,
          teleportCooldown: 5000,
        })
        .build();
      const teleporter = testState.enemies[0];

      // Act
      gameLogic.updateEnemyWithStrategy(testState, teleporter, 100);

      // Assert
      expect(teleporter.teleportCooldown).toBeLessThan(5000);
    });

    test('非アクティブな敵は更新されない（距離Infinity）', () => {
      // Arrange: 非アクティブな wanderer を配置
      const testState = GameStateBuilder.create()
        .withEnemy('wanderer', {
          x: 3.5,
          y: 3.5,
          active: false,
          actTime: 99999,
        })
        .build();
      const wanderer = testState.enemies[0];

      // Act
      const d = gameLogic.updateEnemyWithStrategy(testState, wanderer, 16).distance;

      // Assert
      expect(d).toBe(Infinity);
    });

    test('updateEnemyはタイプに応じたAIを呼び出す', () => {
      // Arrange: 開放空間で wanderer を配置（壁衝突を回避）
      const testState = GameStateBuilder.create()
        .withOpenMaze()
        .withPlayer({ x: 1.5, y: 1.5 })
        .withEnemy('wanderer', {
          x: 3.5,
          y: 3.5,
          active: true,
        })
        .withEnemySpeed(0.006)
        .build();
      const wanderer = testState.enemies[0];
      const initX = wanderer.x;
      const initY = wanderer.y;

      // Act: 多くのフレームで更新
      for (let i = 0; i < 100; i++) {
        gameLogic.updateEnemyWithStrategy(testState, wanderer, 16);
      }

      // Assert: 100フレーム後、位置が変わっている
      const moved = wanderer.x !== initX || wanderer.y !== initY;
      expect(moved).toBe(true);
    });
  });

  describe('updatePlayer（加速ブースト）', () => {
    test('加速ブースト中は速度が上がる', () => {
      // Arrange: 開放空間で壁衝突を回避して比較
      const stateNormal = GameStateBuilder.create()
        .withOpenMaze()
        .withPlayer({ x: 3.5, y: 3.5, angle: 0, stamina: 100 })
        .build();
      const stateBoosted = GameStateBuilder.create()
        .withOpenMaze()
        .withPlayer({ x: 3.5, y: 3.5, angle: 0, stamina: 100 })
        .withSpeedBoost(5000)
        .build();

      const x0 = 3.5;
      const dt = 16;

      // Act
      gameLogic.updatePlayer(
        stateNormal,
        { left: false, right: false, forward: true, backward: false },
        dt
      );
      gameLogic.updatePlayer(
        stateBoosted,
        { left: false, right: false, forward: true, backward: false },
        dt
      );

      // Assert: 開放空間なので両方必ず移動し、加速の方が大きい
      const movedNormal = Math.abs(stateNormal.player.x - x0);
      const movedBoosted = Math.abs(stateBoosted.player.x - x0);

      expect(movedNormal).toBeGreaterThan(0);
      expect(movedBoosted).toBeGreaterThan(movedNormal);
    });
  });

  describe('隠れているときの敵', () => {
    /** 広場の隅の隠れ場所にいるプレイヤーと、少し離れてそちらを向く追跡型 */
    const setup = (enemy: Partial<Enemy>) =>
      GameStateBuilder.create()
        .withOpenMaze()
        .withPlayer({ x: 1.5, y: 1.5 })
        .withHideSpot(1.5, 1.5)
        .withEnemySpeed(0.002)
        .withEnemy('chaser', { x: 4.5, y: 1.5, dir: Math.PI, ...enemy })
        .build();

    const hideFor = (s: GameState, ms: number) => {
      for (let t = 0; t < ms; t += 16) {
        s.gTime += 16;
        gameLogic.updateHiding(s, true, 16);
        s.enemies.forEach(e => gameLogic.updateEnemyWithStrategy(s, e, 16));
      }
    };

    test('視認中の追跡型の目の前で隠れても、追いつかれてダメージを受ける', () => {
      const s = setup({ aiState: 'chase', lastSeenX: 1.5, lastSeenY: 1.5 });
      hideFor(s, 3000);
      expect(s.hiding).toBe(true);
      expect(s.lives).toBe(4);
      expect(s.msg).toBe('💔 触れられて見つかった！');
    });

    test('見つかる前に隠れれば、正面にいる追跡型にも見つからない', () => {
      const s = setup({ aiState: 'patrol' });
      hideFor(s, 160);
      expect(s.enemies[0].aiState).toBe('patrol');
    });

    test.each(['wanderer', 'teleporter'] as const)('隠れていても %s に触れられるとダメージを受ける', type => {
      const s = GameStateBuilder.create()
        .withOpenMaze()
        .withPlayer({ x: 1.5, y: 1.5 })
        .withHideSpot(1.5, 1.5)
        .withEnemy(type, { x: 1.7, y: 1.5, teleportCooldown: 5000 })
        .build();
      hideFor(s, 16);
      expect(s.lives).toBe(4);
    });
  });

  describe('捕縛時の鍵ドロップ', () => {
    test('鍵を持って接触すると取得済みの鍵スロットを復活させて落とす（配列長は不変）', () => {
      const s = GameStateBuilder.create()
        .withPlayer({ x: 1.5, y: 1.5 })
        .withEnemy('chaser', { x: 1.5, y: 1.8, active: true })
        .withKeys(2, 3)
        .build();
      // 実プレイでは鍵は開始時に配置され、取得すると got=true になる。
      // 取得済み鍵スロット2つを用意（keys=2 と整合）。
      s.items = [
        { x: 5, y: 5, type: 'key', got: true },
        { x: 6, y: 6, type: 'key', got: true },
      ];
      const beforeLen = s.items.length;
      const enemy = s.enemies[0];

      gameLogic.updateEnemyWithStrategy(s, enemy, 16);

      expect(s.keys).toBe(1);
      // 新規 push しない＝配列長（＝ライト数）は不変
      expect(s.items).toHaveLength(beforeLen);
      // 取得済みスロットの1つが未取得の落とし鍵として歩けるセルに復活
      const dropped = s.items.filter((i) => i.type === 'key' && i.dropped && !i.got);
      expect(dropped).toHaveLength(1);
      expect(s.maze[dropped[0].y][dropped[0].x]).toBe(0);
      expect(s.msg).toBe('🔑 鍵を落とした！');
    });

    test('鍵0で接触してもドロップせず keys は負にならない', () => {
      const s = GameStateBuilder.create()
        .withPlayer({ x: 1.5, y: 1.5 })
        .withEnemy('chaser', { x: 1.5, y: 1.8, active: true })
        .withKeys(0, 3)
        .build();
      const enemy = s.enemies[0];

      gameLogic.updateEnemyWithStrategy(s, enemy, 16);

      expect(s.keys).toBe(0);
      expect(s.items.some((i) => i.dropped)).toBe(false);
      expect(s.msg).toBe('💔 ダメージ！');
    });

    test('無敵中は接触してもドロップしない（1接触=最大1ドロップ）', () => {
      const s = GameStateBuilder.create()
        .withPlayer({ x: 1.5, y: 1.5 })
        .withEnemy('chaser', { x: 1.5, y: 1.8, active: true })
        .withKeys(2, 3)
        .withInvincibility(1000)
        .build();
      s.items = [
        { x: 5, y: 5, type: 'key', got: true },
        { x: 6, y: 6, type: 'key', got: true },
      ];
      const enemy = s.enemies[0];

      gameLogic.updateEnemyWithStrategy(s, enemy, 16);

      expect(s.keys).toBe(2);
      expect(s.items.some((i) => i.dropped)).toBe(false);
    });

    test('落下先が自セルしかない詰み位置では鍵を落とさない（即再回収での無効化を防ぐ）', () => {
      // 中央だけ通路・四方が壁の 3x3。落下先候補が無く chooseDropCell は自セルへ
      // フォールバックする。そこに落とすと即再回収でペナルティが消えるため落とさない。
      const boxed = [
        [1, 1, 1],
        [1, 0, 1],
        [1, 1, 1],
      ];
      const s = GameStateBuilder.create()
        .withMaze(boxed)
        .withPlayer({ x: 1.5, y: 1.5 })
        .withEnemy('chaser', { x: 1.5, y: 1.6, active: true })
        .withKeys(2, 3)
        .build();
      s.items = [
        { x: 5, y: 5, type: 'key', got: true },
        { x: 6, y: 6, type: 'key', got: true },
      ];
      const enemy = s.enemies[0];

      gameLogic.updateEnemyWithStrategy(s, enemy, 16);

      expect(s.keys).toBe(2);
      expect(s.items.some((i) => i.dropped)).toBe(false);
      expect(s.msg).toBe('💔 ダメージ！');
    });

    test('壁際で捕まっても敵は壁にめり込まず歩けるセルに留まる', () => {
      // 敵を上端の壁(y=0)の近くに置き、北向きへ押し戻される状況を作る。
      // 押し戻し先を検査しないと敵が壁に埋まって動けなくなる回帰を防ぐ。
      const s = GameStateBuilder.create()
        .withPlayer({ x: 1.5, y: 1.5 })
        .withEnemy('chaser', { x: 1.5, y: 1.4, active: true })
        .withKeys(0, 3)
        .build();
      const enemy = s.enemies[0];

      gameLogic.updateEnemyWithStrategy(s, enemy, 16);

      expect(mazeService.isWalkable(s.maze, enemy.x, enemy.y)).toBe(true);
    });
  });

  describe('落とした鍵の再回収', () => {
    test('落とした鍵を拾い直すと keys は戻るがスコア/コンボは増えない', () => {
      const s = GameStateBuilder.create()
        .withPlayer({ x: 2.5, y: 1.5 })
        .withScore(500)
        .withCombo(3, 1000)
        .build();
      s.keys = 1;
      s.items = [{ x: 2, y: 1, type: 'key', got: false, dropped: true }];

      gameLogic.updateItems(s);

      expect(s.keys).toBe(2);
      expect(s.score).toBe(500);
      expect(s.combo).toBe(3);
      expect(s.items[0].got).toBe(true);
    });

    test('通常の鍵は従来通りスコアが加算される（リグレッション防止）', () => {
      const s = GameStateBuilder.create()
        .withPlayer({ x: 2.5, y: 1.5 })
        .withScore(500)
        .build();
      s.keys = 0;
      s.items = [{ x: 2, y: 1, type: 'key', got: false }];

      gameLogic.updateItems(s);

      expect(s.keys).toBe(1);
      expect(s.score).toBeGreaterThan(500);
    });
  });

  describe('鍵の取得', () => {
    const createKeyState = () =>
      GameStateBuilder.create().withItem('key', 1, 1).withPlayer({ x: 1.5, y: 1.5 }).withScore(0);

    test('最初の鍵は 100pt・コンボ 1 になり、取得音が鳴る', () => {
      const s = createKeyState().build();
      s.gTime = 20000; // 前回の取得（0ms）から時間窓を過ぎている

      gameLogic.updateItems(s);

      expect(s.keys).toBe(1);
      expect(s.score).toBe(100);
      expect(s.combo).toBe(1);
      expect(audioPort.play).toHaveBeenCalledWith('key', 0.45);
    });

    test('時間窓内に続けて取ると、コンボに応じて加点が増える', () => {
      const s = createKeyState().withCombo(2, 4000).build();
      s.gTime = 5000;

      gameLogic.updateItems(s);

      expect(s.combo).toBe(3);
      expect(s.score).toBe(300);
    });
  });

  test('地図を取ると地図の音が鳴る', () => {
    const s = GameStateBuilder.create()
      .withItem('map', 1, 1)
      .withPlayer({ x: 1.5, y: 1.5 })
      .build();

    gameLogic.updateItems(s);

    expect(audioPort.play).toHaveBeenCalledWith('mapReveal', 0.4);
  });

  test('体力が満タンなら回復薬を取ってもライフは増えない', () => {
    const s = GameStateBuilder.create()
      .withLives(5, 5)
      .withItem('heal', 1, 1)
      .withPlayer({ x: 1.5, y: 1.5 })
      .build();

    gameLogic.updateItems(s);

    expect(s.lives).toBe(5);
  });

  test('敵がプレイヤーを見つけると警戒音だけが鳴り、発見の合図は音にならない', () => {
    const s = GameStateBuilder.create()
      .withEnemy('chaser', { x: 3.5, y: 1.5, dir: Math.PI, active: true })
      .build();

    const { events } = gameLogic.updateEnemyWithStrategy(s, s.enemies[0], 16);

    expect(events.map((event) => event.type)).toEqual(['SOUND_PLAY', 'ENEMY_ALERT']);
    expect(audioPort.play.mock.calls).toEqual([['alert', 0.35]]);
  });

  test.each([
    ['右', 2.5, 1],
    ['左', 0.5, -1],
  ])('%sにいる敵の声は、その側から聞こえる', (_side, enemyY, expectedPan) => {
    // angle=0（+x 向き）のプレイヤーから見て +y が右
    const s = GameStateBuilder.create()
      .withPlayer({ x: 1.5, y: 1.5, angle: 0 })
      .withEnemy('wanderer', { x: 1.5, y: enemyY, active: true })
      .build();

    gameLogic.updateSounds(s, 1, 16, s.enemies[0]);

    const [sound, , pan] = audioPort.playSpatial.mock.calls[0];
    expect(sound).toBe('enemy');
    expect(pan).toBeCloseTo(expectedPan);
  });
});
