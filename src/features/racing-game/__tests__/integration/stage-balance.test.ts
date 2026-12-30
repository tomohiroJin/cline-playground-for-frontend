/**
 * 持ち時間とメダルの基準が、走り方の差を分けることのテスト
 *
 * 何も押さない・真ん中を走る・内側を攻める（ドリフトあり）を、全ステージ・両ルート・両難易度で走らせる。
 * 運転手は人より正確なので、ここで通ることは「人にちょうどよい」ことを意味しない。
 * STAGE_BALANCE_REPORT にファイル名を入れて走らせると、タイムの表を書き出す。
 */
import { writeFileSync } from 'node:fs';
import type { CampaignDifficulty } from '../../domain/race/difficulty';
import type { BranchSide, Stage } from '../../domain/race/stage';
import { getAllStages } from '../../domain/race/stage-catalog';
import {
  createCenterDriver, createDriftDriver, createIdleDriver, createInsideDriver, runStage, type StageRun,
} from '../helpers/campaign-drivers';

interface Lane { name: string; stage: Stage; side?: BranchSide; difficulty: CampaignDifficulty }

const LANES: Lane[] = (['NORMAL', 'HARD'] as const).flatMap(difficulty =>
  getAllStages().flatMap(stage => {
    const sides = stage.branch ? (['a', 'b'] as const) : [undefined];
    return sides.map(side => ({ name: `${difficulty} ${stage.id}${side ?? ''}`, stage, side, difficulty }));
  }));

const report: string[] = [];
const describeRun = ({ kind, timeSec, rank }: StageRun) => `${kind === 'cleared' ? rank : '時間切れ'} ${timeSec.toFixed(2)}`;

afterAll(() => {
  const file = process.env.STAGE_BALANCE_REPORT;
  if (file) writeFileSync(file, report.join('\n'));
});

describe.each(LANES)('$name', ({ name, stage, side, difficulty }) => {
  const run = (driver: Parameters<typeof runStage>[1]) => runStage(stage, driver, difficulty, side);

  it('何も押さなければ時間切れ（1・2 は銅まで）、真ん中なら金以外でクリア、内側なら金', () => {
    const idle = run(createIdleDriver);
    const center = run(createCenterDriver);
    const inside = run(createInsideDriver);
    const drift = run(createDriftDriver);
    report.push([name, ...[idle, center, inside, drift].map(describeRun)].join(' | '));

    if (stage.id >= 3) expect(idle.kind).toBe('time_up');
    else if (difficulty === 'NORMAL') expect(idle).toMatchObject({ kind: 'cleared', rank: 'BRONZE' });
    else expect(idle.rank).not.toMatch(/GOLD|SILVER/);

    expect(center.kind).toBe('cleared');
    expect(center.rank).not.toBe('GOLD');
    expect(inside).toMatchObject({ kind: 'cleared', rank: 'GOLD' });
    expect(drift).toMatchObject({ kind: 'cleared', rank: 'GOLD' });
    if (difficulty === 'NORMAL') expect(center.rank).toBe('SILVER');
  });
});
