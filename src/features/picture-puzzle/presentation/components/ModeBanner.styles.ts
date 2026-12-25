import styled from 'styled-components';
import { galleryTokens } from '../gallery-theme';

export const Banner = styled.div`
  width: 100%;
  max-width: 620px;
  box-sizing: border-box;
  margin: 0 0 14px;
  padding: 10px 14px;
  background: ${galleryTokens.mat};
  border: 1px solid ${galleryTokens.gold};
  border-radius: 4px;
  color: ${galleryTokens.ink};
  font-size: 0.85rem;
  line-height: 1.6;
  text-align: center;

  /* 低い画面では1行にまとめ、盤面に高さを回す */
  @media (max-height: 480px) {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0 14px;
    max-width: none;
    margin-bottom: 6px;
    padding: 4px 8px;
    font-size: 0.75rem;
  }
`;

export const BannerHeading = styled.div`
  font-weight: bold;
  color: ${galleryTokens.goldText};
`;

/** 条件を横に並べ、狭い画面では折り返す */
export const Conditions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0 18px;
`;

export const Condition = styled.span<{ $missed: boolean }>`
  color: ${({ $missed }) => ($missed ? galleryTokens.sub : galleryTokens.ink)};
`;
