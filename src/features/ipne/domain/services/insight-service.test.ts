/**
 * 調査の成果のテスト
 */
import { SeededRandomProvider } from '../../__tests__/helpers/scenario-helpers';
import { createTestMap } from '../../__tests__/test-utils';
import { GAME_BALANCE } from '../config/game-balance';
import { STAGE_CONFIGS } from '../config/stage-config';
import { createPlayer } from '../entities/player';
import { Direction } from '../types/world';
import { Player } from '../types/player';
import { dashPlayer } from './dash-service';
import { applyInsight, ensureInsightOffer, getFocusMultiplier, INSIGHTS, listInsightNames } from './insight-service';

const random = new SeededRandomProvider(5);
const learner = (overrides: Partial<Player> = {}): Player => ({ ...createPlayer(5, 5), pendingInsights: 1, ...overrides });

it('1回の挑戦で調べられる数だけ選んでも、候補が尽きない', () => {
  const total = Object.values(STAGE_CONFIGS).reduce((sum, { survey }) => sum + survey.points, 0);
  let player = learner({ pendingInsights: total });
  for (let i = 0; i < total; i++) {
    const [first] = ensureInsightOffer(player, [], random);
    expect(first).toBeDefined();
    player = applyInsight(player, first);
  }
  expect(player.pendingInsights).toBe(0);
  expect(player.insights).toHaveLength(total);
});

it('選ばずに開き直しても候補は変わらず、選べなくなったものが混じれば引き直す', () => {
  const offer = ensureInsightOffer(learner(), [], random);
  expect(offer).toHaveLength(GAME_BALANCE.insights.offerSize);
  expect(ensureInsightOffer(learner(), offer, random)).toBe(offer);
  const exhausted = ensureInsightOffer(learner({ insights: ['longStride'] }), ['longStride'], random);
  expect(exhausted).not.toContain('longStride');
});

it('レベルを上げず、残りの数だけ選べる', () => {
  const learned = applyInsight(learner(), 'focusEdge');
  expect(learned).toMatchObject({ level: 1, pendingInsights: 0, insights: ['focusEdge'] });
  expect(applyInsight(learned, 'focusEdge')).toBe(learned);
});

it('生還の意志は、最大 HP と今の HP を増やす', () => {
  const learned = applyInsight(learner({ hp: 4, maxHp: 20 }), 'vitality');
  expect(learned).toMatchObject({ hp: 4 + GAME_BALANCE.insights.maxHp, maxHp: 20 + GAME_BALANCE.insights.maxHp });
});

it('見切りの刃で倍率が、長い踏み込みで回避の距離が伸びる', () => {
  expect(getFocusMultiplier(learner({ insights: ['focusEdge', 'focusEdge'] })))
    .toBe(getFocusMultiplier(learner()) + GAME_BALANCE.insights.focusMultiplier * 2);
  const reach = (player: Player) => dashPlayer(player, Direction.RIGHT, [], createTestMap(14, 14), 1000).player.x;
  expect(reach(learner({ insights: ['longStride'] }))).toBe(reach(learner()) + 1);
});

it('重ねた成果は、名前に回数を添える', () => {
  expect(listInsightNames(learner({ insights: ['earlySign', 'vitality', 'earlySign'] }))).toEqual(['先読み×2', '生還の意志']);
  expect(INSIGHTS.every(({ description }) => description.length <= 24)).toBe(true);
});
