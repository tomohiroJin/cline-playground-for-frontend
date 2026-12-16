/**
 * 構築画面と獲得の画面に出すステージの予告のテスト（段階3・設計書 §7.1）
 *
 * 予告は台本（`waves`）から導出する。宣言を別に書かないので、予告が台本と食い違うことが
 * 構造的に起きない（親 §5.3）。敵の種類の並びは `ENEMY_IDS` の順。
 */
import { stagePreviewOf, tierPreviewOf } from './stage-preview';
import { STAGES } from '../domain/expedition/stage-pool';
import type { StageDefinition } from '../domain/expedition/stage-definition';

const stageOf = (id: string): StageDefinition => {
  const found = STAGES.find((s) => s.id === id);
  if (!found) throw new Error(`ステージ ${id} が見つからない`);
  return found;
};

describe('tierPreviewOf', () => {
  it.each([
    [1, '層1: 隘路 または 涸れ沢（雑兵・俊足・群れ・重装）'],
    [2, '層2: 石切場 または 鴉の谷（雑兵・俊足・群れ・重装・鴉・盾衛・癒し手）'],
    [3, '層3: 城下 または 灰の丘（雑兵・俊足・群れ・重装・鴉・盾衛・癒し手）'],
  ] as const)('層%i の2本の名前と、2本の台本に出る敵の種類を出す', (tier, expected) => {
    expect(tierPreviewOf(tier)).toBe(expected);
  });
});

describe('stagePreviewOf', () => {
  it.each([
    ['narrows', '次: 隘路（雑兵・重装）'],
    ['dry-creek', '次: 涸れ沢（雑兵・俊足・群れ）'],
    ['quarry', '次: 石切場（雑兵・群れ・重装・盾衛）'],
    ['raven-valley', '次: 鴉の谷（雑兵・俊足・群れ・鴉・癒し手）'],
    ['castle-town', '次: 城下（雑兵・俊足・群れ・重装・鴉・盾衛・癒し手）'],
    ['ash-hill', '次: 灰の丘（雑兵・群れ・重装・盾衛・癒し手）'],
  ])('%s の名前と、台本に出る敵の種類を出す', (id, expected) => {
    expect(stagePreviewOf(stageOf(id))).toBe(expected);
  });

  it('台本を変えると予告も変わる（宣言ではなく台本から導出している）', () => {
    const quarry = stageOf('quarry');
    const changed: StageDefinition = {
      ...quarry,
      waves: [{ startTick: 0, entries: [{ enemyId: 'mender', count: 1, laneIndex: 0, spawnIntervalTicks: 1 }] }],
    };
    expect(stagePreviewOf(changed)).toBe('次: 石切場（癒し手）');
  });

  it('同じ種類が複数の波・レーンに出ても1回だけ出す', () => {
    // 隘路は雑兵が3つの波すべてに出る
    expect(stagePreviewOf(stageOf('narrows')).match(/雑兵/g)).toHaveLength(1);
  });
});
