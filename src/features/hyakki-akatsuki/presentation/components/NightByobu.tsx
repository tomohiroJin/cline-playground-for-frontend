/**
 * 夜が終わった画面の、小さな屏風。十二扇のうち、どこが埋まり、どこが白いままかと、今夜増えた扇を見せる。
 * 押すと、屏風を開く。
 */
import React from 'react';
import styled from 'styled-components';
import { YOKAI_IDS } from '../../domain/yokai';
import type { YokaiId } from '../../domain/yokai';
import { COLORS } from '../colors';
import { MINCHO, YOKAI_FUDA } from '../yokai-fuda';
import { ByobuStrip } from './ByobuStrip';

const Panel = styled.button`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(100%, 392px);
  padding: 8px 10px 10px;
  box-sizing: border-box;
  border: 1px solid ${COLORS.oudo};
  border-radius: 8px;
  background: ${COLORS.kuro};
  color: ${COLORS.kinari};
  font-size: 0.9375rem;
  text-align: left;
  cursor: pointer;
`;

const Lead = styled.span`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
`;

const Count = styled.strong`
  font-family: ${MINCHO};
  font-size: 1.0625rem;
`;

const Open = styled.span`
  text-decoration: underline;
  text-underline-offset: 3px;
`;

const Added = styled.span`
  font-size: 0.8125rem;
`;

type NightByobuProps = {
  readonly seen: ReadonlyArray<YokaiId>;
  /** 今夜増えた扇 */
  readonly added: ReadonlyArray<YokaiId>;
  readonly onOpen: () => void;
  readonly buttonRef: React.Ref<HTMLButtonElement>;
};

export const NightByobu: React.FC<NightByobuProps> = ({ seen, added, onOpen, buttonRef }) => (
  <Panel ref={buttonRef} type="button" data-testid="night-byobu" onClick={onOpen}>
    <Lead>
      <Count>
        屏風 {seen.length}／{YOKAI_IDS.length}
      </Count>
      <Open>開く</Open>
    </Lead>
    <ByobuStrip seen={seen} added={added} />
    {added.length > 0 && <Added data-testid="added-fans">今夜増えた扇 {added.map((yokai) => YOKAI_FUDA[yokai]).join(' ')}</Added>}
  </Panel>
);
