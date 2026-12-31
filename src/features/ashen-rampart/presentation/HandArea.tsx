/**
 * 灰燼の城壁 - 手札と資源（下部固定）
 *
 * 手札・マナ・墓地・統合タイマーを1つのグループにまとめ、
 * 同時に走査する枠を減らす（設計書 §9.1）。
 */
import React from 'react';
import styled from 'styled-components';
import { getCardDefinition } from '../domain/cards/card-pool';
import { HAND_LIMIT } from '../domain/cards/deck';
import type { CombatState } from '../domain/combat/combat-state';
import { DRAW_INTERVAL_TICKS, PLACE_COOLDOWN_TICKS } from '../domain/combat/combat-state';
import { COLORS } from './theme';
import { baseIncomeText } from './base-income-text';
import { CardArt } from './CardArt';
import { CardBadge } from './CardBadge';
import { cardBadgesOf, cardStatsOf, toSeconds } from './card-text';
import { getUnitVisual, roleLabelOf } from './unit-visual';
import { HandNoticeSlot } from './HandNoticeSlot';
import { StartPrompt } from './StartPrompt';
import {
  HAND_BAND_PX,
  HAND_CARD_ROW_PX,
  HAND_ROW_GAP_PX,
  HAND_SLOT_COUNT,
  MEDIA_HAND_COMPACT,
  MEDIA_SIDE_BY_SIDE,
  MEDIA_STACKED_NARROW_HAND,
  STACKED_HAND_LAYOUT,
} from './layout-constants';

/**
 * 手札の帯。高さは StageView の Screen が決める変数（--hand-band-h）に従う
 *
 * 帯の高さは札の段の数で決まり、手札の枚数では変わらない（画面の寸法の設計書 §3.4）。
 */
const Bar = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: var(--hand-band-h, ${HAND_BAND_PX}px);
  box-sizing: border-box;
  padding: 8px;
  background: ${COLORS.dominant};
  color: ${COLORS.secondary};
  border-top: 1px solid ${COLORS.grid};
`;

const Row = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: nowrap;
`;

const Track = styled.div`
  position: relative;
  flex: 1;
  min-width: 160px;
  height: 6px;
  background: ${COLORS.grid};
`;

const Marker = styled.div<{ $ratio: number; $color: string; $warning?: boolean }>`
  position: absolute;
  top: -2px;
  left: ${({ $ratio }) => Math.max(0, Math.min(1, $ratio)) * 100}%;
  width: ${({ $warning }) => ($warning ? '6px' : '3px')};
  height: 10px;
  background: ${({ $warning, $color }) => ($warning ? COLORS.danger : $color)};
`;

/**
 * 手札の札の格子（画面の寸法の設計書 §3.2・§3.4）
 *
 * 横並びは HAND_SLOT_COUNT（HAND_LIMIT + 1）枠の1段。魔力炉が上限を超えて入った
 * 6枚目も2段目に回らない。縦1列は6枚ぶんの段を固定し、帯の高さを枚数で変えない。
 */
const Cards = styled.div`
  display: grid;
  grid-template-columns: repeat(${STACKED_HAND_LAYOUT.wide.columns}, minmax(0, 1fr));
  grid-auto-rows: ${HAND_CARD_ROW_PX}px;
  gap: ${HAND_ROW_GAP_PX}px 8px;

  @media ${MEDIA_STACKED_NARROW_HAND} {
    grid-template-columns: repeat(${STACKED_HAND_LAYOUT.narrow.columns}, minmax(0, 1fr));
  }

  @media ${MEDIA_SIDE_BY_SIDE} {
    grid-template-columns: repeat(${HAND_SLOT_COUNT}, minmax(0, 1fr));
  }
`;

/** 簡略化した手札の札の絵の大きさ（px）。札の幅を抑えるため縮める */
const HAND_ART_COMPACT_PX = 28;

/**
 * 札のボタン。絵（左）と文字の列（右）の横並び
 *
 * 絵を名前の上に置くと札の高さ 50px（HAND_CARD_ROW_PX）に収まらないため、
 * 名前の左に置き、名前の行と数値の行の2行にまたがらせる（本人の選択 2026-12-04）。
 * 札の幅が絵の分（約40px）広がるのは承知の上。
 *
 * 最小幅は 0 にし、格子の枠より広がらないようにする。名前は省略記号で削らない
 * （親 §6.1 の約束）。中身が切れていないかは E2E で測る。
 */
const Card = styled.button<{ $selected: boolean }>`
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  min-width: 0;
  min-height: 44px;
  padding: 6px 8px;
  text-align: left;
  background: ${({ $selected }) => ($selected ? COLORS.opportunity : 'transparent')};
  color: ${({ $selected }) => ($selected ? COLORS.dominant : COLORS.secondary)};
  border: 1px solid ${COLORS.secondary};
  border-radius: 4px;
  cursor: pointer;
  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

/**
 * 札の絵の置き場所。簡略化のとき（MEDIA_HAND_COMPACT）は中の絵（CardArt）を外側から縮める
 *
 * CardArt 自身にメディアクエリを持たせると、デッキ構成・獲得の3択の絵まで縮む。
 */
const HandArt = styled.span`
  display: inline-flex;
  flex: none;

  @media ${MEDIA_HAND_COMPACT} {
    & > * {
      width: ${HAND_ART_COMPACT_PX}px;
      height: ${HAND_ART_COMPACT_PX}px;
    }
  }
`;

/** 名前の行と数値の行を縦に積む文字の列 */
const CardText = styled.span`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

const CardHead = styled.span`
  display: flex;
  align-items: center;
  gap: 4px;
`;

const StatRow = styled.span`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  font-size: 11px;
  opacity: 0.85;
`;

/**
 * 主要数値（cardStatsOf）
 *
 * MEDIA_HAND_COMPACT のときだけ、1つ目も含めてすべて隠す（数値はコストだけにする。
 * 本人の選択 2026-12-04・設計書 §9 の5）。攻撃力などは置いた後の能力表示で読む。
 * DOM には常に出すため、jsdom（メディアクエリを解釈しない）でも通常の描画として検査できる。
 */
const Stat = styled.span`
  @media ${MEDIA_HAND_COMPACT} {
    display: none;
  }
`;

/** 属性バッジの並び。MEDIA_HAND_COMPACT のときだけ隠す */
const Badges = styled.span`
  display: flex;
  gap: 4px;

  @media ${MEDIA_HAND_COMPACT} {
    display: none;
  }
`;

const CardSlot = styled.div`
  position: relative;
  display: flex;
  align-items: stretch;
  gap: 2px;
  min-width: 0;
`;

/**
 * 魔力炉専用のクールダウンゲージ
 *
 * クールダウンは魔力炉だけに課されるため、ゲージも魔力炉の札にだけ出す。
 * 他の札は常に置けるので、ゲージを出すとかえって誤解を招く。
 */
const CooldownBar = styled.div<{ $ratio: number }>`
  position: absolute;
  left: 0;
  right: 0;
  bottom: -3px;
  height: 3px;
  background: ${COLORS.grid};

  &::after {
    content: '';
    display: block;
    height: 100%;
    width: ${({ $ratio }) => Math.max(0, Math.min(1, $ratio)) * 100}%;
    background: ${COLORS.opportunity};
  }
`;

/**
 * 捨札ボタン
 *
 * Card は disabled={!affordable} のため、内側に置くと払えない札を捨てられない。
 * 兄弟要素にする（ボタンの入れ子は HTML としても不正）。
 */
const DiscardButton = styled.button`
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  background: transparent;
  color: ${COLORS.secondary};
  border: 1px solid ${COLORS.grid};
  border-radius: 4px;
  cursor: pointer;
  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

interface Props {
  state: CombatState;
  selectedIndex: number | null;
  onSelect: (handIndex: number) => void;
  /** 手札から1枚捨てる。マナが足りない札にも到達できる唯一の手段 */
  onDiscard: (handIndex: number) => void;
  /** 溢れて失った札の名前。表示は呼び出し側が一定時間で消す */
  overflowNotice?: string;
  /** 始める前だけ渡す。通知の枠に「開始」を出し、札は説明を読むために選べるだけにする（Issue #460） */
  onStart?: () => void;
}

export const HandArea: React.FC<Props> = ({
  state,
  selectedIndex,
  onSelect,
  onDiscard,
  overflowNotice,
  onStart,
}) => {
  const isWaitingToStart = onStart !== undefined;
  const shortage = state.deck.hand
    .map((id) => getCardDefinition(id).cost - state.mana)
    .filter((diff) => diff > 0);
  const maxShortage = shortage.length > 0 ? Math.max(...shortage) : 0;
  /**
   * 「このままだと溢れる」と言えるのは、まだ引く札が残っているときだけ
   *
   * `runDraw`（tick-supply.ts）は山札が空でもドローのタイマーを回し続けるため、
   * 手札の枚数だけを見ると**山札が尽きた後（ランの後半4割・設計書 §2.3）は
   * 決して起きない溢れについて警告が鳴り続ける**。
   * 終盤に札を抱えることは判定項目3（決着時に手札が1枚以上残る）が
   * 誘発したい行動そのものなので、それを常時の警告状態として提示してはいけない。
   */
  const isHandFull = state.deck.hand.length >= HAND_LIMIT;
  const willOverflow = isHandFull && state.deck.drawPile.length > 0;

  return (
    <Bar data-testid="hand-band">
      <Row>
        <span>マナ {state.mana}</span>
        <span data-testid="base-income" title="城の基本収入。一定時間ごとにマナが1増えます">
          {baseIncomeText(state.tick)}
        </span>
        <span>墓地 {state.deck.graveyard.length}</span>
        <Track>
          <Marker
            $ratio={1 - state.ticksToDraw / DRAW_INTERVAL_TICKS}
            $color={COLORS.secondary}
            $warning={willOverflow}
            aria-label={
              willOverflow
                ? `手札がいっぱいです。次のドローまで ${toSeconds(state.ticksToDraw)}秒。このままだとあふれてライフを1失います`
                : `次のドローまで ${toSeconds(state.ticksToDraw)}秒`
            }
          />
        </Track>
      </Row>
      {onStart ? (
        <StartPrompt onStart={onStart} />
      ) : (
        <HandNoticeSlot overflowNotice={overflowNotice} willOverflow={willOverflow} maxShortage={maxShortage} />
      )}
      <Cards role="group" aria-label="手札" data-slot-count={HAND_SLOT_COUNT}>
        {state.deck.hand.map((cardId, index) => {
          const card = getCardDefinition(cardId);
          const affordable = card.cost <= state.mana;
          const roleLabel = roleLabelOf(getUnitVisual(cardId).role);
          // 魔力炉・徴発は役割名とカード名が同じ文字列になる（例:「魔力炉」）。
          // その場合まで前置すると「魔力炉 魔力炉」と同じ語を2回読み上げてしまうため省く。
          const cardLabel = roleLabel === card.name ? card.name : `${roleLabel} ${card.name}`;
          return (
            <CardSlot key={`${cardId}-${index}`}>
              <Card
                type="button"
                $selected={selectedIndex === index}
                aria-pressed={selectedIndex === index}
                aria-label={`${cardLabel} コスト${card.cost}`}
                disabled={!affordable && !isWaitingToStart}
                onClick={() => onSelect(index)}
              >
                <HandArt>
                  <CardArt cardId={cardId} />
                </HandArt>
                <CardText>
                  {/* data-hand-part は E2E で札の中身の高さを測る印（Task 7 Step 7） */}
                  <CardHead data-hand-part="head">{card.name}</CardHead>
                  <StatRow data-hand-part="stats">
                    <span data-hand-cost>コスト{card.cost}</span>
                    {cardStatsOf(cardId).map((stat) => (
                      <Stat key={stat} data-hand-stat>
                        {stat}
                      </Stat>
                    ))}
                    {/* 簡略化のとき（MEDIA_HAND_COMPACT）は数値をコストだけにし、バッジも
                      CSS で隠す。DOM からは削らない（Important I2）。切れていないことは
                      E2E（screen-layout.spec.ts）で測る（Playwright はこの単体テストの対象外） */}
                    <Badges data-hand-badges="true">
                      {cardBadgesOf(cardId).map((badge) => (
                        <CardBadge key={badge}>{badge}</CardBadge>
                      ))}
                    </Badges>
                  </StatRow>
                </CardText>
              </Card>
              <DiscardButton
                type="button"
                aria-label={`${card.name}を捨てる`}
                disabled={isWaitingToStart}
                onClick={() => onDiscard(index)}
              >
                ×
              </DiscardButton>
              {card.type === 'reactor' && (
                <CooldownBar
                  data-overflow-decoration="true"
                  $ratio={1 - state.placeCooldown / PLACE_COOLDOWN_TICKS}
                  aria-label={`次に置けるまで ${toSeconds(state.placeCooldown)}秒`}
                />
              )}
            </CardSlot>
          );
        })}
      </Cards>
    </Bar>
  );
};
