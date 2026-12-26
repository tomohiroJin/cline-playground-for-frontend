// ステージごとの性質・硬いブロック・エンドレスのテスト

import { createSeededRandom } from '../../../tests/seeded-random';
import { runAutopilot } from '../__tests__/helpers/autopilot';
import { createBlock, createBullet, createGrid } from '../__tests__/helpers/factories';
import { blockDomain } from './block';
import { CONFIG } from './constants';
import { gameLogic } from './game-logic';
import { stageDomain } from './stage';

const { width: W, height: H } = CONFIG.grid;
const FINAL = CONFIG.stages.length;
const create = (stage: number) => stageDomain.create(stage, 0, W, H);
const countCells = (stage: number) => create(stage).grid.flat().filter(c => c !== null).length;

describe('ステージごとの性質', () => {
  test('ステージ1は空の盤面から、ステージ2と4は違う形の盤面から始まること', () => {
    expect(countCells(1)).toBe(0);
    expect(countCells(2)).toBeGreaterThan(0);
    expect(create(4).grid).not.toEqual(create(2).grid);
  });

  test('硬いブロックはステージ3から出ること', () => {
    expect([1, 2, 3, 4].map(s => stageDomain.getRule(s).hardChance > 0)).toEqual([false, false, true, true]);
  });

  test('どの始まりの盤面にも、最初から揃ったラインや、デンジャーラインに届くマスが無いこと', () => {
    for (let stage = 1; stage <= FINAL + 12; stage++) {
      const { grid } = create(stage);
      expect(grid.some(row => row.every(c => c !== null))).toBe(false);
      expect(gameLogic.isGameOver(grid)).toBe(false);
    }
  });

  test('盤面のあるステージでは、自機が積もったマスの上から始まること', () => {
    const { grid, playerY } = create(2);
    expect(playerY).toBe(gameLogic.calculatePlayerY(grid));
  });
});

describe('硬いブロック', () => {
  const shoot = (block = createBlock({ x: 5, y: 9, shape: [[1, 1]], power: 'triple', hard: true }), onPowerUp = jest.fn()) => ({
    onPowerUp,
    result: gameLogic.processBullets(Math.random, [createBullet({ x: 5, y: 10 })], [block], createGrid(), W, H, onPowerUp),
  });

  test('1発目は殻が割れるだけで、マスは落ちず、点もパワーアップも入らないこと', () => {
    const { result, onPowerUp } = shoot();
    expect(result.blocks).toEqual([expect.objectContaining({ shape: [[1, 1]], hard: false })]);
    expect(result).toMatchObject({ knocked: [], score: 0, hitCount: 1, bullets: [] });
    expect(onPowerUp).not.toHaveBeenCalled();
  });

  test('2発目からは普通のブロックとして撃ち落とせること', () => {
    const { result, onPowerUp } = shoot(shoot().result.blocks[0]);
    expect(result.knocked).toHaveLength(1);
    expect(result.score).toBe(CONFIG.score.block);
    expect(onPowerUp).toHaveBeenCalledWith('triple', 5, 9);
  });

  test('指定した割合で生成されること', () => {
    const random = createSeededRandom(1);
    const hardCount = (chance: number) =>
      Array.from({ length: 200 }, () => blockDomain.create(random, W, [], 0, chance)).filter(b => b.hard).length;
    expect(hardCount(0)).toBe(0);
    expect(hardCount(1)).toBe(200);
    expect(hardCount(0.3)).toBeGreaterThan(30);
    expect(hardCount(0.3)).toBeLessThan(90);
  });
});

describe('エンドレス', () => {
  test('最終ステージより後だけがエンドレスで、クリアしても終わらないこと', () => {
    expect([FINAL, FINAL + 1].map(stageDomain.isEndless)).toEqual([false, true]);
    expect([FINAL, FINAL + 1].map(stageDomain.isFinal)).toEqual([true, false]);
  });

  test('必要ライン数は増えていき、上限で止まること', () => {
    const needed = Array.from({ length: 10 }, (_, i) => create(FINAL + 1 + i).linesNeeded);
    expect(needed[0]).toBeGreaterThan(CONFIG.stages[FINAL - 1]);
    expect(needed[1]).toBeGreaterThan(needed[0]);
    expect(needed[9]).toBe(CONFIG.endless.maxLines);
  });

  test('進むほどブロックの出る間隔が縮み、下限で止まること', () => {
    const interval = (stage: number) => gameLogic.getSpawnInterval(300, stage);
    expect(interval(FINAL + 1)).toBeLessThan(interval(FINAL));
    expect(interval(FINAL + 2)).toBeLessThan(interval(FINAL + 1));
    expect(interval(FINAL + 50)).toBe(interval(FINAL + 51));
    expect(interval(FINAL + 50)).toBeGreaterThan(0);
  });

  test('記録は、難易度ごとに通常と別の枠へ残すこと', () => {
    expect(stageDomain.getRecordKey('hard', FINAL)).toBe('hard');
    expect(stageDomain.getRecordKey('hard', FINAL + 1)).toBe('hard-endless');
  });

  test('エンドレスの最初のステージも、順に撃てばクリアできること', () => {
    expect(runAutopilot({ seed: 1, stage: FINAL + 1, moveMs: 80 }).outcome).toBe('clear');
  });
});

describe('遊びの記録', () => {
  test('次のステージへ引き継げること', () => {
    const stats = { lines: 3, shotCells: 40, maxCombo: 12, seconds: 60 };
    expect(stageDomain.create(2, 0, W, H, stats).stats).toEqual(stats);
    expect(create(1).stats).toEqual({ lines: 0, shotCells: 0, maxCombo: 0, seconds: 0 });
  });
});
