/**
 * 集めた調査記録の読み返し（一時停止の画面で使う）
 */
import React from 'react';
import { SURVEY_RECORDS } from '../../domain/config/survey-records';
import type { Player } from '../../domain/types/player';
import { SurveyLogBox, SurveyLogText, SurveyLogTitle } from './SurveyRecord.styles';

export const SurveyLog: React.FC<{ player: Player }> = ({ player: { knownRecords } }) => {
  const records = SURVEY_RECORDS.filter(({ id }) => knownRecords.includes(id));
  if (records.length === 0) return null;
  return (
    <SurveyLogBox aria-label="調査記録" tabIndex={0}>
      <SurveyLogTitle>調査記録 {records.length} / {SURVEY_RECORDS.length}</SurveyLogTitle>
      {records.map(({ id, text }) => <SurveyLogText key={id}>{id}　{text}</SurveyLogText>)}
    </SurveyLogBox>
  );
};
