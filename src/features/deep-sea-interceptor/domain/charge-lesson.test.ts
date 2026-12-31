import { CHARGE_LESSON_COUNT, CHARGE_LESSON_DELAY_MS, DIFFICULTY_CONFIG, STAGE_CONFIG } from './constants';
import { spawnEnemies } from './enemy-update';
import { buildGameState, buildUiState } from '../test-factories';

const START = 50_000;
const spawnAt = (elapsedMs: number, stage = 1, gd = buildGameState({ gameStartTime: START })) => {
  spawnEnemies(() => 0.5, gd, STAGE_CONFIG[stage], DIFFICULTY_CONFIG.standard, buildUiState({ stage }), START + elapsedMs, []);
  return gd;
};

describe('ステージ1の序盤の、縦に並ぶ敵', () => {
  test('決まった時刻に1組だけ、同じ横位置に縦に並んで出ること', () => {
    const gd = spawnAt(CHARGE_LESSON_DELAY_MS);
    expect(gd.enemies).toHaveLength(CHARGE_LESSON_COUNT);
    expect(new Set(gd.enemies.map(e => e.x)).size).toBe(1);
    expect(new Set(gd.enemies.map(e => e.y)).size).toBe(CHARGE_LESSON_COUNT);
    expect(gd.chargeLessonTime).toBe(START + CHARGE_LESSON_DELAY_MS);

    spawnAt(CHARGE_LESSON_DELAY_MS + 100, 1, gd);
    expect(gd.enemies).toHaveLength(CHARGE_LESSON_COUNT);
  });

  test('時刻の前と、ほかのステージでは出ないこと', () => {
    expect(spawnAt(CHARGE_LESSON_DELAY_MS - 1).enemies).toHaveLength(0);
    expect(spawnAt(CHARGE_LESSON_DELAY_MS, 2).enemies).toHaveLength(0);
  });
});
