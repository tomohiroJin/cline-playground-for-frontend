/**
 * 調査を終えた直後に、報酬と記録を数秒だけ見せる（ゲームは止めない）
 */
import React from 'react';
import { findSurveyRecord } from '../../domain/config/survey-records';
import { SurveyNoticeAnchor, SurveyNoticeBox, SurveyNoticeTitle } from './SurveyRecord.styles';

/** 60字ほどを戦いの合間に読める長さ。読み逃しても、一時停止の画面で読み返せる */
export const SURVEY_NOTICE_MS = 9000;

export interface SurveyNotice {
  recordId?: string;
  reward: 'upgrade' | 'heal';
  isStageComplete: boolean;
  /** 消える時刻 */
  until: number;
}

const getRewardText = ({ reward, isStageComplete }: SurveyNotice): string => {
  const base = reward === 'upgrade' ? '★ 強化 +1' : 'HP 回復';
  return isStageComplete ? `${reward === 'upgrade' ? `${base}・` : ''}この層の調査をすべて完了 HP 全回復` : base;
};

export const SurveyNoticeView: React.FC<{ notice?: SurveyNotice; now: number }> = ({ notice, now }) => {
  if (!notice || now >= notice.until) return null;
  const record = notice.recordId === undefined ? undefined : findSurveyRecord(notice.recordId);
  return (
    <SurveyNoticeAnchor>
      <SurveyNoticeBox role="status">
        <SurveyNoticeTitle>調査記録{record && ` ${record.id}`}　{getRewardText(notice)}</SurveyNoticeTitle>
        {record?.text}
      </SurveyNoticeBox>
    </SurveyNoticeAnchor>
  );
};
