/**
 * 調査記録のテスト
 */
import { getNextSurveyRecord, SURVEY_RECORDS } from './survey-records';
import { getStageConfig } from './stage-config';

describe('調査記録', () => {
  it('各ステージに、調査地点と同じ数だけある', () => {
    for (const stage of [1, 2, 3, 4, 5] as const) {
      expect(SURVEY_RECORDS.filter(record => record.stage === stage)).toHaveLength(getStageConfig(stage).survey.points);
    }
  });

  it.each(SURVEY_RECORDS)('記録 $id は、戦いながら読める長さ（40〜80字）', ({ text }) => {
    expect(text.length).toBeGreaterThanOrEqual(40);
    expect(text.length).toBeLessThanOrEqual(80);
  });

  it('前の挑戦で読んだものは後回しにし、全部読んでいれば初めから読む', () => {
    expect(getNextSurveyRecord(1, [], ['1-1'])?.id).toBe('1-2');
    expect(getNextSurveyRecord(1, ['1-2', '1-3'], ['1-1', '1-2', '1-3'])?.id).toBe('1-1');
    expect(getNextSurveyRecord(1, [], ['1-1', '1-2', '1-3'])?.id).toBe('1-1');
  });

  it('ステージの中では、まだ読んでいないものを順に読む', () => {
    expect(getNextSurveyRecord(2, ['1-1'])?.id).toBe('2-1');
    expect(getNextSurveyRecord(2, ['1-1', '2-1'])?.id).toBe('2-2');
    expect(getNextSurveyRecord(1, ['1-1', '1-2', '1-3'])).toBeUndefined();
  });
});
