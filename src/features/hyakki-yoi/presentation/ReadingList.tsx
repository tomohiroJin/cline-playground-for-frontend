/**
 * 絵巻の下に置く、読み返せる場面の一覧（導入と、届いた幕間）。結末は、巻末の赤い円から読み返す。
 */
import React from 'react';
import styled from 'styled-components';
import type { Interlude, InterludeId } from '../domain/stories';
import { COLORS, CONTROL_SIZE_PX } from './theme';

type ReadingListProps = {
  readonly interludes: ReadonlyArray<Interlude>;
  /** 見た幕間。まだ見ていないものには印を付ける */
  readonly seen: ReadonlyArray<InterludeId>;
  readonly onOpenIntro: () => void;
  readonly onOpenInterlude: (id: InterludeId) => void;
};

const List = styled.ul`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0 4px;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const ReadButton = styled.button`
  min-height: ${CONTROL_SIZE_PX}px;
  padding: 0 8px;
  border: 0;
  background: transparent;
  color: ${COLORS.kinari};
  font-size: 0.9375rem;
  text-decoration: underline;
  text-decoration-color: ${COLORS.shu};
  text-underline-offset: 0.4em;
  cursor: pointer;

  &:focus-visible {
    outline: 3px solid ${COLORS.shu};
    outline-offset: -2px;
  }
`;

const ReadingList: React.FC<ReadingListProps> = ({ interludes, seen, onOpenIntro, onOpenInterlude }) => (
  <List aria-label="読み返す">
    <li>
      <ReadButton type="button" onClick={onOpenIntro}>
        はじまり
      </ReadButton>
    </li>
    {interludes.map(({ id, title }) => (
      <li key={id}>
        <ReadButton type="button" onClick={() => onOpenInterlude(id)}>
          {title}
          {seen.includes(id) ? '' : '（未読）'}
        </ReadButton>
      </li>
    ))}
  </List>
);

export default ReadingList;
