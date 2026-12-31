/**
 * 調査の知らせと、記録の読み返しのテスト
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { SURVEY_RECORDS } from '../../domain/config/survey-records';
import { createPlayer } from '../../domain/entities/player';
import { SurveyLog } from './SurveyLog';
import { SurveyNoticeView } from './SurveyNotice';

const [first, second] = SURVEY_RECORDS;

describe('調査を終えた知らせ', () => {
  const notice = { recordId: first.id, reward: 'upgrade' as const, isStageComplete: false, until: 1000 };

  it('報酬と記録を出し、時間が来ると消える', () => {
    const { rerender } = render(<SurveyNoticeView notice={notice} now={999} />);
    expect(screen.getByRole('status')).toHaveTextContent('★ 強化 +1');
    expect(screen.getByRole('status')).toHaveTextContent(first.text);
    rerender(<SurveyNoticeView notice={notice} now={1000} />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('その層をすべて調べると、全回復を知らせる', () => {
    render(<SurveyNoticeView notice={{ ...notice, isStageComplete: true }} now={0} />);
    expect(screen.getByRole('status')).toHaveTextContent('HP 全回復');
  });
});

describe('記録の読み返し', () => {
  it('集めた記録だけを、物語の順に出す', () => {
    render(<SurveyLog player={{ ...createPlayer(1, 1), surveyLog: [second.id, first.id] }} />);
    const text = screen.getByLabelText('調査記録').textContent ?? '';
    expect(text).toContain('2 / 15');
    expect(text.indexOf(first.text)).toBeLessThan(text.indexOf(second.text));
  });

  it('1つもなければ、何も出さない', () => {
    const { container } = render(<SurveyLog player={createPlayer(1, 1)} />);
    expect(container).toBeEmptyDOMElement();
  });
});
