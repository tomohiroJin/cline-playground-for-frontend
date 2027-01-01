/**
 * 調査の表示（終えた知らせ・一時停止中の読み返し）のスタイル
 */
import styled from 'styled-components';
import { DESK } from '../hud-theme';

/** 操作ボタンのすぐ上に置くための、高さのない目印（親の gap 1rem の分を打ち消す） */
export const SurveyNoticeAnchor = styled.div`
  position: relative;
  flex-shrink: 0;
  width: 100%;
  height: 0;
  margin-top: -1rem;
  pointer-events: none;

  @media (max-width: 480px) {
    position: static;
  }

  ${DESK} {
    position: static;
  }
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
  background: rgba(9, 13, 19, 0.9);
  border-left: 3px solid #7ce8d6;
  color: #e2e8f0;
  font-size: 0.8125rem;
  line-height: 1.6;
  text-align: left;
  pointer-events: none;
  z-index: 14;

  /* 縦画面では、戦場と操作の間に小地図があるので、戦場の上端に重ねる（自分は中央、番人の体力は下端） */
  @media (max-width: 480px) {
    top: 9rem;
    bottom: auto;
  }

  /* 広い画面では、戦場もボスの体力も隠さないよう、右の欄のキーの早見の下に出す */
  ${DESK} {
    top: 20.5rem;
    right: 0.75rem;
    bottom: auto;
    left: auto;
    transform: none;
    width: 13.75rem;
    font-size: 0.75rem;
    line-height: 1.5;
  }
`;

export const SurveyNoticeTitle = styled.div`
  color: #7ce8d6;
  font-size: 0.75rem;
  font-weight: bold;
`;

export const SurveyLogBox = styled.section`
  box-sizing: border-box;
  width: min(32rem, calc(100vw - 2rem));
  max-height: 38vh;
  margin-bottom: 1.25rem;
  overflow-y: auto;
  padding: 0.5rem 1rem;
  background: rgba(8, 20, 28, 0.7);
  border: 1px solid rgba(124, 232, 214, 0.35);
  border-radius: 0.5rem;
  color: #e2e8f0;
  font-size: 0.8125rem;
  line-height: 1.7;
  text-align: left;
`;

export const SurveyLogTitle = styled.h3`
  margin: 0.25rem 0;
  color: #7ce8d6;
  font-size: 0.875rem;
`;

export const SurveyLogText = styled.p`
  margin: 0.5rem 0;
`;
