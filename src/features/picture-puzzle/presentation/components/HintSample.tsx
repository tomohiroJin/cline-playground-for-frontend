import React from 'react';
import styled from 'styled-components';
import { galleryTokens } from '../gallery-theme';

const Figure = styled.figure`
  /* 盤面と一緒に画面に入る大きさにする */
  width: clamp(120px, 24vh, 220px);
  margin: 0;
  padding: 8px;
  box-sizing: border-box;
  background: ${galleryTokens.mat};
  border: 1px solid ${galleryTokens.gold};
  color: ${galleryTokens.sub};
  font-size: 0.75rem;
  text-align: center;

  @media (min-width: 900px) {
    width: 220px;
  }

  /* 盤面が画面より高いときも、スクロールに付いてきて全体が見える */
  position: sticky;
  top: 12px;
  bottom: 12px;
`;

const SampleImage = styled.img`
  display: block;
  width: 100%;
  height: auto;
  margin-bottom: 4px;
`;

/** 完成した絵の見本。ピースと重ならないよう、盤面の外に置く */
export const HintSample: React.FC<{ readonly imageUrl: string }> = ({ imageUrl }) => (
  <Figure>
    <SampleImage src={imageUrl} alt="完成した絵の見本" title="ヒント画像" />
    <figcaption>見本</figcaption>
  </Figure>
);
