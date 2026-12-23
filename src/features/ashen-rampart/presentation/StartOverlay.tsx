/**
 * 灰燼の城壁 - 開始前オーバーレイ
 *
 * 「何の説明もカウントダウンもなしだと焦る」への対応。
 * リアルタイムの緊張感は保ちたいので、説明は静止した状態で先に済ませる。
 */
import React from 'react';
import styled from 'styled-components';
import { COLORS } from './theme';
import { HEADER_CLEARANCE } from './layout-constants';
import { HAND_LIMIT } from '../domain/cards/deck';
import { BASE_MANA_INTERVAL_TICKS } from '../domain/combat/combat-state';
import { toSeconds } from './card-text';

const Panel = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: flex-start;
  padding: 24px;
  padding-top: ${HEADER_CLEARANCE};
  background: ${COLORS.dominant};
  color: ${COLORS.secondary};
  /* 他の画面の上に重ねる。重ねないと結果画面と縦に積まれて 200dvh になる（反復7 画面の寸法・設計書 §5） */
  position: fixed;
  inset: 0;
  z-index: 20;
  overflow-y: auto;
  box-sizing: border-box;
`;

const List = styled.ul`
  margin: 0;
  padding-left: 20px;
  line-height: 1.8;
`;

const StartButton = styled.button`
  min-height: 44px;
  padding: 0 20px;
  background: ${COLORS.opportunity};
  color: ${COLORS.dominant};
  border: none;
  border-radius: 4px;
  font-weight: 700;
  cursor: pointer;
`;

interface Props {
  /** 第1ウェーブの予告文字列 */
  preview: string;
  onStart: () => void;
  /** 遊び終えた後に結果画面から読み返すときは true。ボタンを「閉じる」にし、最初の波の予告を出さない */
  isReview?: boolean;
}

export const StartOverlay: React.FC<Props> = ({ preview, onStart, isReview = false }) => (
  <Panel data-testid="ashen-rampart-start-overlay" data-header-clearance={HEADER_CLEARANCE}>
    <h2>砦を守る</h2>
    <p>敵を通すとライフが減ります。0 になると敗北です。</p>
    <List>
      <li>カードを選んで盤面に置きます。道に置くと敵を足止めできます。置けない場所は灰色の斜線で暗くなります</li>
      <li>燠火はクリックで再点火できます（マナも配置の間隔も消費しません）</li>
      <li>盤面の設置物や敵をタップすると範囲と能力が表示されます（札を選んでいても可）</li>
      <li>スペースキーで一時停止できます。盤面と手札は見られますが、置くことはできません</li>
      <li>一時停止中は「やめる」で遠征を切り上げて、デッキの組み直しに戻れます</li>
      <li>手札は{HAND_LIMIT}枚まで。いっぱいのまま引くと札があふれ、ライフを1失います</li>
      <li>いらない札は札の横の「×」で捨てられます（マナは戻りません）</li>
      <li>マナは城から{toSeconds(BASE_MANA_INTERVAL_TICKS)}秒ごとに1ずつ入ります。魔力炉を置くとさらに増えます</li>
      <li>射程を持つ敵は、経路の脇に置いた守り手も射程内なら壊します</li>
    </List>
    {!isReview && <p>最初の波: {preview}</p>}
    <StartButton type="button" onClick={onStart}>
      {isReview ? '閉じる' : '開始'}
    </StartButton>
  </Panel>
);
