/**
 * 夜の終わりの「次の夜の当て」。1つだけ出す。
 * 白い扇が残っていれば、そのうちの1つと、ばあさまの手がかり。そろっていれば、一夜で十二扇の目標と自己最高。
 */
import React from 'react';
import styled from 'styled-components';
import type { AkatsukiRecord } from '../../application/record';
import { FAN_HINTS, nextAimOf } from '../../domain/hints';
import { REACH_NOTE, describeBestNight, goalOf } from '../best-night-text';
import { COLORS } from '../colors';
import { fanNameOf } from '../fan-names';
import { MINCHO } from '../yokai-fuda';

const Card = styled.section`
  width: min(100%, 392px);
  padding: 8px 12px;
  box-sizing: border-box;
  border: 1px dashed ${COLORS.oudo};
  border-radius: 8px;
  text-align: left;
`;

const Title = styled.h2`
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.6;
`;

const Text = styled.p`
  margin: 2px 0 0;
  font-family: ${MINCHO};
  font-size: 0.9375rem;
  line-height: 1.7;
`;

export const NextAim: React.FC<{ readonly record: AkatsukiRecord }> = ({ record }) => {
  const aim = nextAimOf(record.seen);
  return (
    <Card aria-label="次の夜の当て" data-testid="next-aim" data-aim={aim ?? 'full-night'}>
      <Title>次の夜の当て{aim && ` ― ${fanNameOf(aim)}（白いまま）`}</Title>
      <Text>
        {aim ? (
          FAN_HINTS[aim].text
        ) : (
          <>
            {goalOf(record.bestNight)}
            {record.bestNight && describeBestNight(record.bestNight)}
            {record.bestNight?.reach !== undefined && REACH_NOTE}
          </>
        )}
      </Text>
    </Card>
  );
};
