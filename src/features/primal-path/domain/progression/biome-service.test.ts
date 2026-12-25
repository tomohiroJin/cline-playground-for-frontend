/**
 * biome-service のテスト
 */
import {
  pickBiomeAuto,
  applyBiomeSelection,
  applyFirstBiome,
  applyAutoLastBiome,
  calcEndlessScale,
  calcEndlessScaleWithAM,
  applyEndlessLoop,
} from './biome-service';
import { makeRun, makeSave } from '../../__tests__/test-helpers';
import { startRunState } from './run-service';
import { startBattle } from '../battle/battle-service';
import { applyChallenge } from '../challenge/challenge-service';
import { CHALLENGES } from '../constants/achievement';
import { ENDLESS_AM_REFLECT_RATIO } from '../constants/scaling';

describe('domain/progression/biome-service', () => {
  describe('pickBiomeAuto', () => {
    it('最初のバイオームは自動選択される', () => {
      const run = makeRun({ cB: 0, bms: ['grassland', 'glacier', 'volcano'] });
      const result = pickBiomeAuto(run);
      expect(result.needSelection).toBe(false);
      expect(result.biome).toBe('grassland');
    });

    it('2番目のバイオームは選択が必要', () => {
      const run = makeRun({ cB: 1, bms: ['grassland', 'glacier', 'volcano'] });
      const result = pickBiomeAuto(run);
      expect(result.needSelection).toBe(true);
      expect(result.options).toHaveLength(2);
    });

    it('最後のバイオームは自動選択される', () => {
      const run = makeRun({ cB: 2, bms: ['grassland', 'glacier', 'volcano'] });
      const result = pickBiomeAuto(run);
      expect(result.needSelection).toBe(false);
    });
  });

  describe('applyBiomeSelection', () => {
    it('選択バイオームを設定してcBを増加する', () => {
      const run = makeRun({ cB: 1, cW: 5 });
      const result = applyBiomeSelection(run, 'glacier');
      expect(result.cBT).toBe('glacier');
      expect(result.cB).toBe(2);
      expect(result.cW).toBe(0);
    });
  });

  describe('applyFirstBiome', () => {
    it('最初のバイオームを設定する', () => {
      const run = makeRun({ cB: 0, bms: ['volcano', 'glacier', 'grassland'] });
      const result = applyFirstBiome(run);
      expect(result.cBT).toBe('volcano');
      expect(result.cB).toBe(1);
    });
  });

  describe('calcEndlessScale', () => {
    it('wave 0の場合1を返す', () => {
      expect(calcEndlessScale(0)).toBe(1);
    });

    it('waveが増加するとスケールが増加する', () => {
      expect(calcEndlessScale(2)).toBeGreaterThan(calcEndlessScale(1));
    });
  });

  describe('calcEndlessScaleWithAM', () => {
    it('aM=1の場合はベーススケールと同じ', () => {
      const base = calcEndlessScale(2);
      expect(calcEndlessScaleWithAM(2, 1)).toBe(base);
    });

    it('aM>1の場合はベーススケールより大きい', () => {
      const base = calcEndlessScale(2);
      expect(calcEndlessScaleWithAM(2, 2)).toBeGreaterThan(base);
    });
  });

  describe('applyAutoLastBiome', () => {
    it('残り1つのバイオームを自動適用する', () => {
      // Arrange
      const run = makeRun({ cB: 2, bms: ['grassland', 'glacier', 'volcano'] });

      // Act
      const result = applyAutoLastBiome(run);

      // Assert
      expect(result.cBT).toBe('volcano');
      expect(result.cB).toBe(3);
    });

    it('残りがない場合はbms[2]にフォールバックする', () => {
      // Arrange
      const run = makeRun({ cB: 3, bms: ['grassland', 'glacier', 'volcano'] });

      // Act
      const result = applyAutoLastBiome(run);

      // Assert
      expect(result.cBT).toBe('volcano');
      expect(result.cB).toBe(4);
    });
  });

  describe('applyEndlessLoop', () => {
    it('リループ時にbc/cW/cBがリセットされる', () => {
      const run = makeRun({ bc: 3, cW: 5, cB: 3, endlessWave: 0 });
      const result = applyEndlessLoop(run, Math.random);
      expect(result.bc).toBe(0);
      expect(result.cW).toBe(0);
      expect(result.cB).toBe(0);
      expect(result.endlessWave).toBe(1);
    });

    it('バイオーム順序がリシャッフルされる', () => {
      const run = makeRun({ bc: 3, cW: 5, cB: 3, endlessWave: 0, bms: ['grassland', 'glacier', 'volcano'] });
      const result = applyEndlessLoop(run, Math.random);
      expect(result.bms).toHaveLength(3);
      // 3つのバイオームが含まれている
      expect(result.bms).toContain('grassland');
      expect(result.bms).toContain('glacier');
      expect(result.bms).toContain('volcano');
    });

    it('cBTが新しいバイオーム順序の最初に設定される', () => {
      const run = makeRun({ bc: 3, cW: 5, cB: 3, endlessWave: 0 });
      const result = applyEndlessLoop(run, Math.random);
      expect(result.cBT).toBe(result.bms[0]);
    });

    it('元のRunStateを変更しない', () => {
      const run = makeRun({ bc: 3, cW: 5, cB: 3, endlessWave: 0 });
      applyEndlessLoop(run, Math.random);
      expect(run.bc).toBe(3);
      expect(run.endlessWave).toBe(0);
    });
  });
});

describe('FB#4: エンドレスチャレンジ', () => {
  it('CHALLENGES に「無限の試練」が存在する', () => {
    const endless = CHALLENGES.find(c => c.id === 'endless');
    expect(endless).toBeDefined();
    expect(endless!.name).toBe('無限の試練');
    expect(endless!.modifiers).toEqual([{ type: 'endless' }]);
  });

  it('applyChallenge で endless 修飾子が適用される', () => {
    const run = makeRun();
    const ch = CHALLENGES.find(c => c.id === 'endless')!;
    const next = applyChallenge(run, ch);
    expect(next.isEndless).toBe(true);
    expect(next.endlessWave).toBe(0);
    expect(next.challengeId).toBe('endless');
  });

  it('startRunState に isEndless/endlessWave の初期値がある', () => {
    const save = makeSave();
    const run = startRunState(0, save, Math.random);
    expect(run.isEndless).toBe(false);
    expect(run.endlessWave).toBe(0);
  });

  it('applyEndlessLoop で bc/cW がリセットされ endlessWave がインクリメントされる', () => {
    const run = makeRun({
      bc: 3, cW: 5, isEndless: true, endlessWave: 0,
      bms: ['grassland', 'glacier', 'volcano'],
    });
    const next = applyEndlessLoop(run, Math.random);
    expect(next.endlessWave).toBe(1);
    expect(next.bc).toBe(0);
    expect(next.cW).toBe(0);
    expect(next.cB).toBe(0);
    // バイオームがリシャッフルされている
    expect(next.bms).toHaveLength(3);
    expect(next.cBT).toBe(next.bms[0]);
  });

  it('applyEndlessLoop が元の RunState を変更しない', () => {
    const run = makeRun({
      bc: 3, cW: 5, isEndless: true, endlessWave: 2,
    });
    const originalBc = run.bc;
    applyEndlessLoop(run, Math.random);
    expect(run.bc).toBe(originalBc);
    expect(run.endlessWave).toBe(2);
  });

  it('startBattle でエンドレススケールが適用される', () => {
    const run = makeRun({
      isEndless: true, endlessWave: 5,
      cBT: 'grassland', cW: 0, cB: 1,
    });
    const battle = startBattle(run, false);
    // endlessScale = 1 + 5 * 0.1 = 1.5 → 敵のHPがスケーリングされている
    expect(battle.en).not.toBeNull();
    // 直接の値は検証が難しいので、エンドレスでない場合と比較
    const normalRun = makeRun({
      isEndless: false, endlessWave: 0,
      cBT: 'grassland', cW: 0, cB: 1,
    });
    const normalBattle = startBattle(normalRun, false);
    expect(battle.en!.hp).toBeGreaterThan(normalBattle.en!.hp);
  });
});

describe('calcEndlessScale', () => {
  it('wave 0 → 1 を返す', () => {
    expect(calcEndlessScale(0)).toBe(1);
  });

  it('負の wave → 1 を返す', () => {
    expect(calcEndlessScale(-1)).toBe(1);
    expect(calcEndlessScale(-5)).toBe(1);
  });

  it('wave が進むと指数的に増加する', () => {
    const s3 = calcEndlessScale(3);
    const s5 = calcEndlessScale(5);
    const s10 = calcEndlessScale(10);

    // 各値が 1 より大きい
    expect(s3).toBeGreaterThan(1);
    expect(s5).toBeGreaterThan(s3);
    expect(s10).toBeGreaterThan(s5);

    // 指数的成長: wave 10 は wave 5 の2倍以上
    expect(s10 / s5).toBeGreaterThan(2);
  });

  it('wave 0 での値は旧スケールと同じ（1.0）', () => {
    expect(calcEndlessScale(0)).toBe(1);
  });
});

describe('calcEndlessScaleWithAM', () => {
  it('wave 0 では aM に関わらず 1 を返す', () => {
    expect(calcEndlessScaleWithAM(0, 1)).toBe(1);
    expect(calcEndlessScaleWithAM(0, 2)).toBe(1);
    expect(calcEndlessScaleWithAM(0, 4)).toBe(1);
  });

  it('aM=1 の場合は calcEndlessScale と同じ値を返す', () => {
    for (const w of [1, 3, 5, 10]) {
      expect(calcEndlessScaleWithAM(w, 1)).toBeCloseTo(calcEndlessScale(w));
    }
  });

  it('aM=2 の場合、敵スケーリングが ×1.5 される', () => {
    const wave = 3;
    const base = calcEndlessScale(wave);
    const withAM2 = calcEndlessScaleWithAM(wave, 2);
    // amExcess=1, amReflect=1+1*0.5=1.5
    expect(withAM2).toBeCloseTo(base * 1.5);
  });

  it('aM=4 の場合、敵スケーリングが ×2.5 される', () => {
    const wave = 5;
    const base = calcEndlessScale(wave);
    const withAM4 = calcEndlessScaleWithAM(wave, 4);
    // amExcess=3, amReflect=1+3*0.5=2.5
    expect(withAM4).toBeCloseTo(base * 2.5);
  });

  it('負の wave では aM に関わらず 1 を返す', () => {
    expect(calcEndlessScaleWithAM(-1, 2)).toBe(1);
  });

  it('ENDLESS_AM_REFLECT_RATIO で反映率が制御される', () => {
    const wave = 5;
    const base = calcEndlessScale(wave);
    const playerAM = 3;
    const expected = base * (1 + (playerAM - 1) * ENDLESS_AM_REFLECT_RATIO);
    expect(calcEndlessScaleWithAM(wave, playerAM)).toBeCloseTo(expected);
  });
});
