import styled from 'styled-components';
import { galleryTokens } from '../gallery-theme';

/** 結果が絵の下に来る画面。絵と一緒に見えるよう詰める */
const COMPACT = '@media (max-width: 759px)';

export const ResultPanel = styled.section`
  /* 額縁の横に入るときは横へ、入らなければ下へ折り返す */
  flex: 1 1 280px;
  max-width: 320px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 16px;
  background: ${galleryTokens.mat};
  border: 1px solid ${galleryTokens.gold};
  color: ${galleryTokens.ink};

  ${COMPACT} {
    max-width: 420px;
    gap: 6px;
    padding: 10px 12px;
  }
`;

export const ResultTitle = styled.h2`
  margin: 0;
  color: ${galleryTokens.goldText};
  font-size: 1.15rem;

  ${COMPACT} {
    font-size: 1rem;
  }
`;

export const Appraisal = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: center;
  gap: 0 8px;
`;

export const AppraisalLabel = styled.span`
  color: ${galleryTokens.sub};
  font-size: 0.75rem;
`;

export const AppraisalValue = styled.span`
  color: ${galleryTokens.goldText};
  font-size: 1.4rem;
  font-weight: bold;

  ${COMPACT} {
    font-size: 1.15rem;
  }
`;

/** 白い台紙の上でも読める濃さのメダル色 */
const MEDAL_COLORS = { gold: '#8a6500', silver: '#5f6470', bronze: '#8c4f22' } as const;

export const Medal = styled.span<{ $medal: keyof typeof MEDAL_COLORS }>`
  color: ${({ $medal }) => MEDAL_COLORS[$medal]};
  font-size: 1.3rem;
  font-weight: bold;

  ${COMPACT} {
    font-size: 1.1rem;
  }
`;

export const BestScoreBadge = styled.div`
  background: linear-gradient(135deg, #ffd700, #ffaa00);
  color: #333;
  padding: 2px 14px;
  border-radius: 999px;
  font-weight: bold;
  font-size: 0.8rem;
`;

export const ResultList = styled.dl`
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 12px;
  margin: 0;
  width: 100%;
  font-size: 0.85rem;

  ${COMPACT} {
    gap: 0 12px;
    font-size: 0.8rem;
  }
`;

export const ResultLabel = styled.dt`
  color: ${galleryTokens.sub};
`;

export const ResultValue = styled.dd`
  margin: 0;
  font-weight: bold;
`;

export const CompletionNote = styled.p`
  margin: 0;
  color: ${galleryTokens.sub};
  font-size: 0.8rem;
  text-align: center;
`;

export const NextGoal = styled.p`
  margin: 0;
  color: ${galleryTokens.goldText};
  font-size: 0.9rem;
  font-weight: bold;
  text-align: center;
  text-wrap: balance;
`;

export const ResultButtons = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
`;

export const ResultButton = styled.button`
  min-height: 40px;
  padding: 6px 14px;
  background: transparent;
  border: 1px solid ${galleryTokens.sub};
  border-radius: 2px;
  color: ${galleryTokens.ink};
  cursor: pointer;
  font-size: 0.85rem;

  &:hover {
    background: ${galleryTokens.cream};
  }

  &:focus-visible {
    outline: 2px solid ${galleryTokens.ink};
    outline-offset: 2px;
  }
`;

/** 次の作品へ進む、いちばん目立つボタン */
export const NextButton = styled(ResultButton)`
  width: 100%;
  min-height: 44px;
  background: ${galleryTokens.ink};
  border-color: ${galleryTokens.ink};
  color: ${galleryTokens.cream};
  font-weight: 600;

  &:hover {
    background: ${galleryTokens.ink};
    filter: brightness(1.15);
  }
`;
