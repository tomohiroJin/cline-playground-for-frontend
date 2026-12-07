/**
 * 灰燼の城壁 - デッキを組む画面の足元の帯と「下にまだ札があります ▼」の見た目
 *
 * DeckBuilder が 200 行を超えるので見た目だけを分けた（判定は deck-footer.ts、測るのは
 * use-content-hidden-below.ts）。
 */
import styled from 'styled-components';
import { COLORS } from './theme';
import { MEDIA_LOW } from './layout-constants';
import { DECK_FOOTER_COLORS, DECK_FOOTER_SHADOW } from './deck-footer';

/**
 * 足元の帯。下に貼り付いたまま、不透明な地・上端の線・上の影で札の一覧と区切る
 * （帯が一覧の下の段を覆い「下が欠けて見えた」。deck-footer.ts）。
 * 左右は Layout の余白まで広げ、帯が画面の幅いっぱいの面として見えるようにする
 */
export const DeckFooterBand = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  position: sticky;
  bottom: 0;
  margin: 0 -16px;
  padding: 12px 16px;
  background: ${DECK_FOOTER_COLORS.background};
  border-top: 1px solid ${DECK_FOOTER_COLORS.line};
  box-shadow: ${DECK_FOOTER_SHADOW};

  /* 低い画面では足元の帯を固定しない。予告の欄と残り枚数を足すと帯が高くなり、低い画面の大半を覆う（設計書 §4.1） */
  @media ${MEDIA_LOW} {
    position: static;
  }
`;

/**
 * 「下にまだ札があります ▼」。帯のすぐ上に重ね、帯の高さは変えない。
 * 押せない飾りなので pointer-events: none（下の札の −/＋ を押す邪魔をしない）。
 * 出し入れは visibility で行い、位置と大きさは揺らさない
 */
export const MoreBelowCue = styled.p<{ $shown: boolean }>`
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  padding: 4px 12px;
  border-radius: 12px;
  background: ${DECK_FOOTER_COLORS.background};
  color: ${COLORS.opportunity};
  font-size: 13px;
  white-space: nowrap;
  pointer-events: none;
  visibility: ${({ $shown }) => ($shown ? 'visible' : 'hidden')};

  /* 帯を固定しない低い画面では、帯が一覧の下にあるので出さない */
  @media ${MEDIA_LOW} {
    display: none;
  }
`;
