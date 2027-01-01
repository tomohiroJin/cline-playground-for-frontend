import { createPlayer } from '../entities/player';
import { createComboState } from './combo-service';
import { SURVEY_RECORDS } from '../config/survey-records';
import { createRunResult, isDeeper } from './run-result';

const run = {
  player: { ...createPlayer(1, 1), level: 7, killCount: 12, damageTaken: 5, bossKills: 1, perks: ['heavyBlow' as const], surveyLog: ['1-1', '1-2'], knownRecords: ['1-1', '1-2', '1-3'], insights: ['earlySign' as const, 'earlySign' as const, 'quietHand' as const] },
  stage: 3 as const,
  cleared: false,
  time: 65_000,
  combo: { ...createComboState(), maxCombo: 4 },
  rewards: [{ stage: 1 as const, reward: 'max_hp' as const }, { stage: 2 as const, reward: 'attack_power' as const }],
};

describe('ランの結果', () => {
  it('到達ステージ・時間・撃破数・レベル・最大コンボ・報酬をまとめる', () => {
    expect(createRunResult(run)).toEqual({
      stage: 3, cleared: false, time: 65_000, level: 7, killCount: 12, maxCombo: 4, surveyCount: 2, knownRecordCount: 3,
      rewards: ['最大HP強化', '攻撃力強化'], titles: [], perks: ['剛撃'], insights: ['先読み×2', '静かな手'],
    });
  });

  it('突破したときだけ、突破のしかたに応じた称号を付ける', () => {
    const titlesOf = (damageTaken: number, bossKills: number) =>
      createRunResult({ ...run, stage: 5, cleared: true, player: { ...run.player, damageTaken, bossKills } })
        .titles.map(title => title.split('（')[0]);
    expect(titlesOf(0, 1)).toEqual(['無傷の踏破', '影の潜行者']);
    expect(titlesOf(3, 5)).toEqual(['核の破壊者']);
    expect(titlesOf(3, 2)).toEqual([]);
  });

  it('これまでの挑戦と合わせて、すべての調査記録を集めて突破すると、称号が付く', () => {
    const player = { ...run.player, bossKills: 2, knownRecords: SURVEY_RECORDS.map(({ id }) => id) };
    expect(createRunResult({ ...run, stage: 5, cleared: true, player }).titles).toEqual([expect.stringContaining('調査完了')]);
  });
});

describe('最深到達の比較', () => {
  const at = (stage: 1 | 2 | 5, killCount: number, cleared = false) => ({ stage, level: 1, killCount, cleared, date: '' });

  it('突破・ステージ・撃破数の順に比べる', () => {
    expect(isDeeper(at(1, 0), undefined)).toBe(true);
    expect(isDeeper(at(2, 1), at(1, 30))).toBe(true);
    expect(isDeeper(at(1, 30), at(2, 1))).toBe(false);
    expect(isDeeper(at(2, 5), at(2, 4))).toBe(true);
    expect(isDeeper(at(2, 4), at(2, 4))).toBe(false);
    expect(isDeeper(at(5, 9, true), at(5, 90))).toBe(true);
  });
});
