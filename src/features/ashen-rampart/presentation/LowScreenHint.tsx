/**
 * 灰燼の城壁 - 低い画面の案内（反復7 画面の寸法・設計書 §3.4）
 *
 * 高さ 500px 未満では手札の帯を固定しない（固定すると画面の半分以上を覆う）ので、
 * 盤面と手札が同時に見えない。タッチ端末には画面を縦にする案内、PC の窓には
 * 窓の高さの案内を出す（第2版は前者を PC の窓にも出していた）。
 */
import React from 'react';
import styled from 'styled-components';
import { MEDIA_LOW } from './layout-constants';

const Hint = styled.p`
  display: none;
  margin: 0 0 8px;
  font-size: 12px;

  @media ${MEDIA_LOW} {
    display: block;
  }
`;

const ForTouch = styled.span`
  display: none;
  @media (pointer: coarse) {
    display: inline;
  }
`;

const ForWindow = styled.span`
  @media (pointer: coarse) {
    display: none;
  }
`;

export const LowScreenHint: React.FC = () => (
  <Hint data-testid="low-screen-hint">
    <ForTouch>画面を縦にすると盤面と手札を同時に見られます</ForTouch>
    <ForWindow>ウィンドウの高さを 500px 以上にすると盤面と手札を同時に見られます</ForWindow>
  </Hint>
);
