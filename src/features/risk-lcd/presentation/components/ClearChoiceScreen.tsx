import React from 'react';
import { CLEAR_CONTINUE, CLEAR_FINISH } from '../ui-config';
import { PerkCard, PerkChoices, PerkDesc, PerkName, PerkOverlay, PerkSub, PerkTitle } from './styles';

interface Props {
  score: number;
  selectedIndex: number;
  onItemClick?: (index: number) => void;
}

const CHOICES = [
  {
    index: CLEAR_CONTINUE,
    nm: '▶ EXTRA へ続ける',
    ds: '終わりのないステージ。進むほど速く、同時障害も増える。避難所は使えない。倒れてもクリアの記録は残る。',
  },
  { index: CLEAR_FINISH, nm: '■ ここで終える', ds: 'いまのスコアで結果を見る。' },
];

// 全ステージクリア後、EXTRA へ続けるか選ぶ画面
const ClearChoiceScreen: React.FC<Props> = ({ score, selectedIndex, onItemClick }) => (
  <PerkOverlay>
    <PerkTitle>STAGE COMPLETE!</PerkTitle>
    <PerkSub>SCORE {score}</PerkSub>
    <PerkChoices>
      {CHOICES.map(({ index, nm, ds }) => (
        <PerkCard key={index} $selected={index === selectedIndex} onClick={() => onItemClick?.(index)}>
          <PerkName>{nm}</PerkName>
          <PerkDesc $strong>{ds}</PerkDesc>
        </PerkCard>
      ))}
    </PerkChoices>
  </PerkOverlay>
);

export default ClearChoiceScreen;
