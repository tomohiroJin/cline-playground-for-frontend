/**
 * 百鬼うつし・暁 ― 辻をやり過ごす 仮ページ
 * 登録だけを先に行うための置き場。ゲーム本体はこのページを差し替えて作る。
 */
import React from 'react';
import styled from 'styled-components';
import { manifest } from '../manifest';

// 色は .docs/hyakki-20261225-01/reference.md の「見た目」による（地は漆黒、文字は生成り色）
const Screen = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  min-height: 100vh;
  padding: 24px;
  background: #0d0015;
  color: #fbfaf5;
  text-align: center;
`;

const Title = styled.h1`
  margin: 0;
  font-size: 1.5rem;
`;

const HyakkiAkatsukiPage: React.FC = () => (
  <Screen>
    <Title>{manifest.title}</Title>
    <p>ただいま準備中です。</p>
  </Screen>
);

export default HyakkiAkatsukiPage;
