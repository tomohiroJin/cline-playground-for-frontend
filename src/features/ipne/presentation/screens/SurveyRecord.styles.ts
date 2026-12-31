/**
 * 調査の表示（終えた知らせ・一時停止中の読み返し）のスタイル
 */
import styled from 'styled-components';

/** 操作ボタンのすぐ上に置くための、高さのない目印（親の gap 1rem の分を打ち消す） */
export const SurveyNoticeAnchor = styled.div`
  position: relative;
  flex-shrink: 0;
  width: 100%;
  height: 0;
  margin-top: -1rem;
  pointer-events: none;
`;

/** 自分の周りと操作ボタンを隠さないよう、その間に出す */
export const SurveyNoticeBox = styled.div`
  box-sizing: border-box;
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: min(30rem, calc(100% - 1rem));
  padding: 0.5rem 0.75rem;
  background: rgba(8, 20, 28, 0.82);
  border-left: 3px solid #22d3ee;
  border-radius: 0.375rem;
  color: #e2e8f0;
  font-size: 0.8125rem;
  line-height: 1.6;
  text-align: left;
  pointer-events: none;
  z-index: 14;
`;

export const SurveyNoticeTitle = styled.div`
  color: #67e8f9;
  font-size: 0.75rem;
  font-weight: bold;
`;

export const SurveyLogBox = styled.section`
  box-sizing: border-box;
  width: min(32rem, calc(100vw - 2rem));
  max-height: 38vh;
  overflow-y: auto;
  padding: 0.5rem 1rem;
  background: rgba(8, 20, 28, 0.7);
  border: 1px solid rgba(103, 232, 249, 0.35);
  border-radius: 0.5rem;
  color: #e2e8f0;
  font-size: 0.8125rem;
  line-height: 1.7;
  text-align: left;
`;

export const SurveyLogTitle = styled.h3`
  margin: 0.25rem 0;
  color: #67e8f9;
  font-size: 0.875rem;
`;

export const SurveyLogText = styled.p`
  margin: 0.5rem 0;
`;
