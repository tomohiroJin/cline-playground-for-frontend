/**
 * 初めて出会ったときの手がかりのテスト
 */
import { createTestEnemy, createTestMap } from '../../__tests__/test-utils';
import { createPlayer } from '../entities/player';
import { startAttackWindup } from '../policies/enemy-ai/attack-state';
import { EnemyType } from '../types/enemy';
import { SurveyState } from '../types/survey';
import { getStageConfig } from './stage-config';
import { findDueTip, TIPS, TipSituation } from './tips';

const player = createPlayer(5, 5);
const calm: TipSituation = {
  player, enemies: [], surveyPoints: [], map: createTestMap(16, 16), walls: [], pendingLevelPoints: 0, stageConfig: getStageConfig(1),
};
const findId = (overrides: Partial<TipSituation>, seen: string[] = []) => findDueTip({ ...calm, ...overrides }, seen)?.id;
const boss = createTestEnemy(EnemyType.BOSS, 7, 5);

it('何も起きていなければ出さない', () => {
  expect(findId({})).toBeUndefined();
});

it.each<[string, Partial<TipSituation>]>([
  ['windup', { enemies: [startAttackWindup(boss, player, 0)] }],
  ['guardian', { enemies: [boss] }],
  ['skill', { player: { ...player, skillGauge: 100 } }],
  ['levelUp', { pendingLevelPoints: 1 }],
  ['survey', { surveyPoints: [{ id: 's', x: 8, y: 5, progress: 0, state: SurveyState.UNTOUCHED }] }],
  ['decoy', { stageConfig: getStageConfig(2) }],
  ['seal', { stageConfig: getStageConfig(3) }],
  ['pulse', { stageConfig: getStageConfig(4) }],
  ['lastGuardian', { stageConfig: getStageConfig(5) }],
])('%s は、初めて出会ったときに1度だけ出る', (id, situation) => {
  expect(findId(situation)).toBe(id);
  expect(findId(situation, [id])).not.toBe(id);
});

it('急ぐものから出す', () => {
  expect(findId({ enemies: [startAttackWindup(boss, player, 0)], pendingLevelPoints: 1 })).toBe('windup');
});

it('戦いながら読める長さにする', () => {
  for (const { text } of TIPS) expect(text.length).toBeLessThanOrEqual(65);
});
