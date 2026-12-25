import React from 'react';
import { volumeLabel } from '../ui-config';
import {
  MenuArrow,
  MenuLabel,
  PauseLayer,
  PauseNote,
  PauseTitle,
  TitleMenu,
  TitleMenuItem,
} from './styles';

interface Props {
  selectedIndex: number;
  volume: number;
  onItemClick: (index: number) => void;
}

// 中断メニュー。止めたまま次の手を考えられないよう、盤面は隠す
const PauseOverlay: React.FC<Props> = ({ selectedIndex, volume, onItemClick }) => (
  <PauseLayer>
    <PauseTitle>PAUSE</PauseTitle>
    <TitleMenu>
      {['つづける', `SOUND ${volumeLabel(volume)}`, 'タイトルへ戻る'].map((label, i) => (
        <TitleMenuItem key={i} $selected={i === selectedIndex} onClick={() => onItemClick(i)}>
          <MenuArrow $visible={i === selectedIndex}>▶</MenuArrow>
          <MenuLabel>{label}</MenuLabel>
        </TitleMenuItem>
      ))}
    </TitleMenu>
    <PauseNote>
      タイトルへ戻ると、
      <br />
      このランの記録と PT は残りません
    </PauseNote>
  </PauseLayer>
);

export default PauseOverlay;
