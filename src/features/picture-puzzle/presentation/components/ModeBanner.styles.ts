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
