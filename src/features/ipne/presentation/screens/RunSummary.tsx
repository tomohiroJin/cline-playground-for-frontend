/**
 * ランの結果の一覧（ゲームオーバーと最終クリアで共用する）
 */
import React from 'react';
import styled from 'styled-components';
import { formatTimeShort } from '../../application/services/timer-service';
import { SURVEY_RECORDS } from '../../domain/config/survey-records';
import { RunResult } from '../../domain/services/run-result';

const Panel = styled.section`
  width: 100%;
  max-width: 22rem;
  box-sizing: border-box;
  padding: 0.75rem 1rem;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 0.5rem;
  color: #e5e7eb;
  font-size: 0.9rem;
`;

const Values = styled.dl`
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.25rem 1rem;
  margin: 0;

  dt {
    color: #94a3b8;
    text-align: left;
  }

  dd {
    margin: 0;
    text-align: right;
    font-weight: bold;
  }
`;

const Title = styled.p`
  margin: 0.5rem 0 0;
  color: #fbbf24;
  font-weight: bold;
`;

const Note = styled.p`
  margin: 0.5rem 0 0;
  color: #7ce8d6;
  font-size: 0.8rem;
`;

/** 同じ報酬は「×2」とまとめる */
const summarizeRewards = (rewards: readonly string[]): string =>
  [...new Set(rewards)]
    .map(label => {
      const count = rewards.filter(reward => reward === label).length;
      return count > 1 ? `${label}×${count}` : label;
    })
    .join('、');

export const RunSummary: React.FC<{ result: RunResult }> = ({ result }) => (
  <Panel aria-label="今回の結果">
    <Values>
      <dt>到達</dt>
      <dd>{result.cleared ? '全ステージ突破' : `STAGE ${result.stage}`}</dd>
      <dt>経過時間</dt>
      <dd>{formatTimeShort(result.time)}</dd>
      <dt>撃破数</dt>
      <dd>{result.killCount}体</dd>
      <dt>レベル</dt>
      <dd>Lv.{result.level}</dd>
      <dt>最大コンボ</dt>
      <dd>{result.maxCombo}</dd>
      <dt>調査記録</dt>
      <dd>累計 {result.knownRecordCount} / {SURVEY_RECORDS.length}件（今回 {result.surveyCount}件）</dd>
      {result.rewards.length > 0 && (
        <>
          <dt>報酬</dt>
          <dd>{summarizeRewards(result.rewards)}</dd>
        </>
      )}
      {result.perks.length > 0 && (
        <>
          <dt>特性</dt>
          <dd>{result.perks.join('、')}</dd>
        </>
      )}
      {result.insights.length > 0 && (
        <>
          <dt>調査の成果</dt>
          <dd>{result.insights.join('、')}</dd>
        </>
      )}
    </Values>
    {!result.cleared && result.knownRecordCount > 0 && result.knownRecordCount < SURVEY_RECORDS.length && (
      <Note>読んだ記録は次の挑戦にも残ります。</Note>
    )}
    {result.titles.map(title => <Title key={title}>★ {title}</Title>)}
  </Panel>
);
