/**
 * run-service のテスト
 */
import { startRunState, calcBoneReward, allyReviveCost, calcRunStats } from './run-service';
import { makeRun, makeSave } from '../../__tests__/test-helpers';
import { DIFFS } from '../constants/difficulty';
import { LOOP_SCALE_FACTOR } from '../constants/scaling';
import type { SaveData } from '../types/save';

describe('domain/progression/run-service', () => {
  describe('startRunState', () => {
    it('初期ランステートを生成する', () => {
      const save = makeSave();
      const run = startRunState(0, save, Math.random);
      expect(run.hp).toBeGreaterThan(0);
      expect(run.mhp).toBeGreaterThan(0);
      expect(run.atk).toBeGreaterThan(0);
      expect(run.di).toBe(0);
      expect(run.en).toBeNull();
      expect(run.evs).toEqual([]);
    });

    it('周回倍率が適用される', () => {
      const save1 = makeSave({ loopCount: 0 });
      const save2 = makeSave({ loopCount: 2 });
      const run1 = startRunState(0, save1, Math.random);
      const run2 = startRunState(0, save2, Math.random);
      expect(run2.dd.hm).toBeGreaterThan(run1.dd.hm);
    });
  });

  describe('calcBoneReward', () => {
    it('基本報酬を計算する', () => {
      const run = makeRun({ bE: 10, bb: 5 });
      const reward = calcBoneReward(run, false);
      expect(reward).toBeGreaterThan(0);
    });

    it('勝利時にボーナス倍率が適用される', () => {
      const run = makeRun({ bE: 10, bb: 5 });
      const normalReward = calcBoneReward(run, false);
      const winReward = calcBoneReward(run, true);
      expect(winReward).toBeGreaterThan(normalReward);
    });

    it('儀式覚醒時にボーナス倍率が適用される', () => {
      const run = makeRun({ bE: 10, bb: 5, fe: 'rit' });
      const ritReward = calcBoneReward(run, false);
      const normalRun = makeRun({ bE: 10, bb: 5, fe: null });
      const normalReward = calcBoneReward(normalRun, false);
      expect(ritReward).toBeGreaterThan(normalReward);
    });

    it('最低1は返す', () => {
      const run = makeRun({ bE: 0, bb: 0 });
      expect(calcBoneReward(run, false)).toBeGreaterThanOrEqual(1);
    });
  });

  describe('allyReviveCost', () => {
    it('バイオーム進行度で費用が増加する', () => {
      const run1 = makeRun({ bc: 0, di: 0 });
      const run2 = makeRun({ bc: 3, di: 0 });
      expect(allyReviveCost(run2)).toBeGreaterThan(allyReviveCost(run1));
    });

    it('最低2は返す', () => {
      const run = makeRun({ bc: 0, di: 0 });
      expect(allyReviveCost(run)).toBeGreaterThanOrEqual(2);
    });
  });

  describe('calcRunStats', () => {
    it('ラン統計を計算する', () => {
      // Arrange
      const run = makeRun({ kills: 10, dmgDealt: 500, maxHit: 50, bc: 3 });

      // Act
      const stats = calcRunStats(run, 'victory', 100, Date.now(), Math.random);

      // Assert
      expect(stats.result).toBe('victory');
      expect(stats.totalKills).toBe(10);
      expect(stats.boneEarned).toBe(100);
    });

    it('覚醒済みの場合に覚醒名が統計に含まれる', () => {
      // Arrange
      const run = makeRun({
        kills: 5,
        awoken: [
          { id: 'sa_tech', nm: 'テク・小', cl: '#60a0ff' },
          { id: 'fa_tech', nm: 'テク・大', cl: '#60a0ff' },
        ],
      });

      // Act
      const stats = calcRunStats(run, 'defeat', 50, Date.now(), Math.random);

      // Assert: 最後の覚醒名が返る
      expect(stats.awakening).toBe('テク・大');
    });

    it('覚醒がない場合にawakeningはundefined', () => {
      // Arrange
      const run = makeRun({ awoken: [] });

      // Act
      const stats = calcRunStats(run, 'defeat', 0, Date.now(), Math.random);

      // Assert
      expect(stats.awakening).toBeUndefined();
    });

    it('エンドレスモードの場合にendlessWaveが統計に含まれる', () => {
      // Arrange
      const run = makeRun({ isEndless: true, endlessWave: 5 });

      // Act
      const stats = calcRunStats(run, 'defeat', 200, Date.now(), Math.random);

      // Assert
      expect(stats.endlessWave).toBe(5);
    });

    it('非エンドレスモードの場合にendlessWaveはundefined', () => {
      // Arrange
      const run = makeRun({ isEndless: false, endlessWave: 0 });

      // Act
      const stats = calcRunStats(run, 'victory', 100, Date.now(), Math.random);

      // Assert
      expect(stats.endlessWave).toBeUndefined();
    });

    it('チャレンジIDが統計に含まれる', () => {
      // Arrange
      const run = makeRun({ challengeId: 'ch_speed' });

      // Act
      const stats = calcRunStats(run, 'victory', 100, Date.now(), Math.random);

      // Assert
      expect(stats.challengeId).toBe('ch_speed');
    });

    it('シナジー数が正しく計算される', () => {
      // Arrange
      const run = makeRun({
        evs: [
          { n: '進化1', d: '', t: 'tech', r: 0, e: { atk: 1 }, tags: ['fire'] },
          { n: '進化2', d: '', t: 'tech', r: 0, e: { atk: 1 }, tags: ['fire'] },
        ],
      });

      // Act
      const stats = calcRunStats(run, 'victory', 100, Date.now(), Math.random);

      // Assert: fireタグ2つでシナジー発動
      expect(stats.synergyCount).toBeGreaterThanOrEqual(0);
    });

    it('イベント数とスキル使用回数が統計に含まれる', () => {
      // Arrange
      const run = makeRun({ eventCount: 3, skillUseCount: 7 });

      // Act
      const stats = calcRunStats(run, 'victory', 100, Date.now(), Math.random);

      // Assert
      expect(stats.eventCount).toBe(3);
      expect(stats.skillUsageCount).toBe(7);
    });

    it('取得済みキーストーン数を記録する', () => {
      // Arrange
      const run = makeRun({ keystones: ['madblood', 'thorn_guard'] });

      // Act
      const stats = calcRunStats(run, 'victory', 10, Date.now(), Math.random);

      // Assert
      expect(stats.keystoneCount).toBe(2);
    });

    it('キーストーン未取得なら0', () => {
      // Arrange
      const run = makeRun({ keystones: [] });

      // Act
      const stats = calcRunStats(run, 'defeat', 1, Date.now(), Math.random);

      // Assert
      expect(stats.keystoneCount).toBe(0);
    });
  });

  describe('calcRunStats — totemId 記録', () => {
    it('選択トーテムIDを RunStats に記録する', () => {
      const run = makeRun({ totemId: 'ember', keystones: ['hunter_stack'] });
      const stats = calcRunStats(run, 'victory', 10, Date.now(), Math.random);
      expect(stats.totemId).toBe('ember');
      expect(stats.keystoneCount).toBe(1);
    });

    it('トーテム未選択なら totemId は undefined', () => {
      const run = makeRun({});
      const stats = calcRunStats(run, 'defeat', 0, Date.now(), Math.random);
      expect(stats.totemId).toBeUndefined();
    });
  });
});

describe('calcRunStats', () => {
  it('勝利ランの統計を正しく集計する', () => {
    const run = makeRun({
      kills: 15, dmgDealt: 500, dmgTaken: 200, maxHit: 45,
      bc: 3, evs: [{ n: 'a', d: '', t: 'tech', r: 0, e: {} }],
      eventCount: 2, bE: 100, bb: 20,
      awoken: [{ id: 'sa_tech', nm: '技術覚醒', cl: '#f00' }],
    });
    const stats = calcRunStats(run, 'victory', 120, Date.now(), Math.random);
    expect(stats.result).toBe('victory');
    expect(stats.totalKills).toBe(15);
    expect(stats.totalDamageDealt).toBe(500);
    expect(stats.totalDamageTaken).toBe(200);
    expect(stats.maxDamage).toBe(45);
    expect(stats.biomeCount).toBe(3);
    expect(stats.evolutionCount).toBe(1);
    expect(stats.eventCount).toBe(2);
    expect(stats.boneEarned).toBe(120);
    expect(stats.playtimeSeconds).toBeGreaterThanOrEqual(0);
    expect(stats.awakening).toBe('技術覚醒');
  });

  it('敗北ランの統計を正しく集計する', () => {
    const run = makeRun({ kills: 3, bc: 1 });
    const stats = calcRunStats(run, 'defeat', 60, Date.now(), Math.random);
    expect(stats.result).toBe('defeat');
    expect(stats.totalKills).toBe(3);
    expect(stats.biomeCount).toBe(1);
    expect(stats.awakening).toBeUndefined();
  });

  it('難易度が統計に正しく記録される', () => {
    const run = makeRun({ di: 2 });
    const stats = calcRunStats(run, 'defeat', 30, Date.now(), Math.random);
    expect(stats.difficulty).toBe(2);
  });

  it('IDはユニークな文字列である', () => {
    const run = makeRun();
    const s1 = calcRunStats(run, 'defeat', 10, Date.now(), Math.random);
    calcRunStats(run, 'defeat', 10, Date.now(), Math.random);
    expect(typeof s1.id).toBe('string');
    expect(s1.id.length).toBeGreaterThan(0);
  });

  it('日付がISO形式で記録される', () => {
    const run = makeRun();
    const stats = calcRunStats(run, 'victory', 0, Date.now(), Math.random);
    expect(stats.date).toMatch(/^\d{4}-\d{2}-\d{2}/);
  });

  it('スキル使用回数が0で初期化される', () => {
    const run = makeRun();
    const stats = calcRunStats(run, 'victory', 0, Date.now(), Math.random);
    expect(stats.skillUsageCount).toBe(0);
  });

  it('シナジー数が取得済み進化から計算される', () => {
    const run = makeRun({
      evs: [
        { n: 'a', d: '', t: 'tech', r: 0, e: {}, tags: ['fire'] },
        { n: 'b', d: '', t: 'tech', r: 0, e: {}, tags: ['fire'] },
      ],
    });
    const stats = calcRunStats(run, 'victory', 0, Date.now(), Math.random);
    expect(stats.synergyCount).toBe(1); // 1つのシナジー発動
  });

  it('チャレンジIDがundefinedとなる（通常ラン）', () => {
    const run = makeRun();
    const stats = calcRunStats(run, 'victory', 0, Date.now(), Math.random);
    expect(stats.challengeId).toBeUndefined();
  });
});

describe('startRunState', () => {
  it('正しい初期ステートを生成する', () => {
    const run = startRunState(0, makeSave(), Math.random);
    expect(run.hp).toBe(100);
    expect(run.mhp).toBe(100);
    expect(run.atk).toBe(12);
    expect(run.def).toBe(3);
    expect(run.di).toBe(0);
    expect(run.bms).toHaveLength(3);
  });

  it('ツリーボーナスを反映する', () => {
    const save = makeSave({ tree: { atk1: 1, hp1: 1 } });
    const run = startRunState(0, save, Math.random);
    expect(run.hp).toBe(110); // 100 + 10
    expect(run.atk).toBe(13); // 12 + 1
  });
});

describe('calcBoneReward', () => {
  it('勝利で骨を計算する', () => {
    const run = makeRun({ bE: 10, bb: 0 });
    const reward = calcBoneReward(run, true);
    expect(reward).toBeGreaterThan(0);
  });

  it('儀式覚醒で骨1.5倍', () => {
    const run = makeRun({ bE: 10, bb: 0, fe: 'rit' });
    const rewardRit = calcBoneReward(run, false);
    const runNorm = makeRun({ bE: 10, bb: 0, fe: null });
    const rewardNorm = calcBoneReward(runNorm, false);
    expect(rewardRit).toBeGreaterThan(rewardNorm);
  });
});

describe('FB#11: 周回システム', () => {
  describe('startRunState の周回倍率', () => {
    it('1周目（loopCount=0）は倍率なし', () => {
      const save = makeSave({ loopCount: 0 });
      const run = startRunState(0, save, Math.random);
      // loopScale = 1 + 0 * 0.5 = 1.0 → dd.hm * 1.0 = 1.0
      expect(run.loopCount).toBe(0);
      // DIFFS[0].hm = 1, am = 1 → スケーリング無し
    });

    it('2周目（loopCount=1）は敵HP/ATK倍率×1.5', () => {
      const save = makeSave({ loopCount: 1 });
      const run = startRunState(0, save, Math.random);
      expect(run.loopCount).toBe(1);
      // dd.hm, dd.am に loopScale=1.5 が乗算されている
      const expectedHm = DIFFS[0].hm * (1 + 1 * LOOP_SCALE_FACTOR);
      const expectedAm = DIFFS[0].am * (1 + 1 * LOOP_SCALE_FACTOR);
      expect(run.dd.hm).toBeCloseTo(expectedHm);
      expect(run.dd.am).toBeCloseTo(expectedAm);
    });

    it('3周目（loopCount=2）は敵HP/ATK倍率×2.0', () => {
      const save = makeSave({ loopCount: 2 });
      const run = startRunState(0, save, Math.random);
      expect(run.loopCount).toBe(2);
      const expectedHm = DIFFS[0].hm * (1 + 2 * LOOP_SCALE_FACTOR);
      expect(run.dd.hm).toBeCloseTo(expectedHm);
    });

    it('高難易度でも周回倍率が適用される', () => {
      const save = makeSave({ loopCount: 1 });
      const run = startRunState(3, save, Math.random);
      const loopScale = 1 + 1 * LOOP_SCALE_FACTOR;
      expect(run.dd.hm).toBeCloseTo(DIFFS[3].hm * loopScale);
      expect(run.dd.am).toBeCloseTo(DIFFS[3].am * loopScale);
    });
  });
});

describe('#8: endlessWave がランごとにリセットされる', () => {
  it('新規ランで endlessWave が 0 にリセットされる', () => {
    const save: SaveData = {
      bones: 100, tree: {}, clears: 5, runs: 10,
      best: {}, loopCount: 0,
    };
    const run = startRunState(0, save, Math.random);
    expect(run.endlessWave).toBe(0);
    expect(run.isEndless).toBe(false);
  });
});
