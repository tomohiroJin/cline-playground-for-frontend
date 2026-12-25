import styled from 'styled-components';
import { galleryTokens } from '../gallery-theme';

/** 盤面が小さくなる画面。結果がひと目で収まるよう詰める */
const COMPACT = '@media (max-width: 480px), (max-height: 480px)';

export const ResultOverlay = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  /* 盤面が小さくて入りきらないときは、上端を切らずにスクロールで見せる */
  justify-content: safe center;
  touch-action: pan-y;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: white;
  z-index: 20;
  padding: 16px;
  overflow-y: auto;

  ${COMPACT} {
    padding: 8px;
  }
`;

export const ResultTitle = styled.h2`
  font-size: 1.4rem;
  margin: 0 0 12px;
  color: ${galleryTokens.gold};

  ${COMPACT} {
    font-size: 1.05rem;
    margin-bottom: 4px;
  }
`;

export const RankLabel = styled.p`
  font-size: 0.62rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  opacity: 0.75;
  margin: 12px 0 2px;

  ${COMPACT} {
    margin: 2px 0 0;
  }
`;

export const ResultList = styled.dl`
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 12px;
  margin: 0 0 12px;
  font-size: 0.9rem;
  width: 100%;
  max-width: 280px;

  ${COMPACT} {
    gap: 0 10px;
    margin-bottom: 4px;
    font-size: 0.78rem;
  }
`;

export const ResultLabel = styled.dt`
  text-align: right;
  opacity: 0.8;
`;

export const ResultValue = styled.dd`
  margin: 0;
  font-weight: bold;
`;

export const MedalLabel = styled.p`
  font-size: 0.62rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  opacity: 0.75;
  margin: 12px 0 2px;

  ${COMPACT} {
    margin: 2px 0 0;
  }
`;

export const Medal = styled.p<{ $medal: 'gold' | 'silver' | 'bronze' }>`
  margin: 0;
  font-size: 1.3rem;
  font-weight: bold;

  ${COMPACT} {
    font-size: 1rem;
    line-height: 1.2;
  }
  color: ${({ $medal }) =>
    $medal === 'gold' ? '#ffd54a' : $medal === 'silver' ? '#d0d0d8' : '#cd9b6a'};
`;

export const BestScoreBadge = styled.div`
  background: linear-gradient(135deg, #ffd700, #ffaa00);
  color: #333;
  padding: 4px 14px;
  border-radius: 999px;
  font-weight: bold;
  font-size: 0.85rem;
  margin-bottom: 12px;

  ${COMPACT} {
    padding: 1px 12px;
    font-size: 0.75rem;
    margin: 2px 0 6px;
  }
`;

/** 狭い画面では隠す。同じ共有ボタンが盤面のすぐ下にもある */
export const WideOnly = styled.div`
  ${COMPACT} {
    display: none;
  }
`;

export const ResultButtons = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
`;

export const ResultButton = styled.button<{ $variant?: 'primary' | 'secondary' }>`
  background-color: ${props => (props.$variant === 'secondary' ? '#2196F3' : 'var(--success-color)')};
  color: white;
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.85rem;
  transition: opacity 0.2s;

  &:hover {
    opacity: 0.85;
  }
`;
