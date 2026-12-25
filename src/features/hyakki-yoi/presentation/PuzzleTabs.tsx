/**
 * 問題の切り替え。前の問題を解くまで、次の問題は選べない。
 */
import React from 'react';
import styled from 'styled-components';
import { COLORS, CONTROL_SIZE_PX } from './theme';

export type PuzzleTab = {
  readonly solved: boolean;
  readonly unlocked: boolean;
};

type PuzzleTabsProps = {
  readonly tabs: ReadonlyArray<PuzzleTab>;
  readonly currentIndex: number;
  readonly onSelect: (index: number) => void;
};

const List = styled.nav`
  display: flex;
  gap: 8px;
`;

const Tab = styled.button`
  min-width: ${CONTROL_SIZE_PX}px;
  min-height: ${CONTROL_SIZE_PX}px;
  border: 1px solid ${COLORS.kinari};
  border-radius: 4px;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  font-size: 1rem;
  cursor: pointer;
  touch-action: manipulation;

  &[aria-current='true'] {
    border-width: 3px;
    font-weight: bold;
  }

  &:disabled {
    border-style: dashed;
    opacity: 0.6;
    cursor: default;
  }
`;

const describeState = ({ solved, unlocked }: PuzzleTab): string =>
  solved ? '（完成）' : unlocked ? '' : '（まだ開いていない）';

/** 色に頼らず、記号でも状態を示す */
const pickSymbol = ({ solved, unlocked }: PuzzleTab): string => (solved ? '済' : unlocked ? '' : '・');

const PuzzleTabs: React.FC<PuzzleTabsProps> = ({ tabs, currentIndex, onSelect }) => (
  <List aria-label="問題の切り替え">
    {tabs.map((tab, index) => (
      <Tab
        key={index}
        type="button"
        aria-label={`第${index + 1}問${describeState(tab)}`}
        aria-current={index === currentIndex}
        disabled={!tab.unlocked}
        onClick={() => onSelect(index)}
      >
        {index + 1}
        {pickSymbol(tab)}
      </Tab>
    ))}
  </List>
);

export default PuzzleTabs;
