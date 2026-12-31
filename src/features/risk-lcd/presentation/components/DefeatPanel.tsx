import React from 'react';
import type { DefeatRecord } from '../../domain/types';
import { DefeatLane, DefeatMap, DefeatMark, DefeatMult, DefeatText } from './styles';

interface Props {
  defeat: DefeatRecord;
}

// 倒れた瞬間（1行の説明と、3レーンの縮図）
const DefeatPanel: React.FC<Props> = ({ defeat }) => {
  const own = defeat.lanes[defeat.lane];
  return (
    <>
      <DefeatText>×{own.mult}・予告{own.forecast}段のレーンで被弾</DefeatText>
      <DefeatMap>
        {defeat.lanes.map((lane, i) => (
          <DefeatLane key={i} $here={i === defeat.lane} data-testid="defeat-lane">
            <DefeatMult>{lane.shelterLeft > 0 ? '避難' : `×${lane.mult}`}</DefeatMult>
            <span>予告{lane.forecast}</span>
            <DefeatMark>{lane.fell ? '╳' : '─'}</DefeatMark>
          </DefeatLane>
        ))}
      </DefeatMap>
    </>
  );
};

export default DefeatPanel;
