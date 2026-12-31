/**
 * 灰燼の城壁 - 選んだ札の説明（Issue #460）
 *
 * 置く前に「何をする札か・どこまで届くか」を読めるようにする。
 * 設置物の能力表示と同じ枠（BoardInfoSlot）に出すので、盤面と手札の位置は動かない。
 */
import React from 'react';
import styled from 'styled-components';
import { getCardDefinition } from '../domain/cards/card-pool';
import { cardStatsOf, towerRangeTextOf } from './card-text';
import { COLORS } from './theme';

const Panel = styled.div`
  box-sizing: border-box;
  padding: 4px 8px;
  font-size: 12px;
  line-height: 17px;
  color: ${COLORS.secondary};
  border: 1px solid ${COLORS.grid};
  border-radius: 4px;
`;

const Head = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 8px;
`;

const Name = styled.strong`
  font-size: 14px;
`;

const Description = styled.p`
  margin: 0;
`;

export const CardInfoPanel: React.FC<{ cardId: string }> = ({ cardId }) => {
  const card = getCardDefinition(cardId);
  const range = towerRangeTextOf(cardId);
  return (
    <Panel data-testid="card-info-panel" role="status">
      <Head>
        <Name>{card.name}</Name>
        {[...(range ? [range] : []), ...cardStatsOf(cardId)].map((stat) => (
          <span key={stat}>{stat}</span>
        ))}
      </Head>
      <Description>{card.description}</Description>
    </Panel>
  );
};
