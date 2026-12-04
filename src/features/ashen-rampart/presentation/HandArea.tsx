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
import { CardArt } from './CardArt';
import { CardBadge } from './CardBadge';
import { cardBadgesOf, cardStatsOf, toSeconds } from './card-text';
import { getUnitVisual, roleLabelOf } from './unit-visual';
import { HandNoticeSlot } from './HandNoticeSlot';

/**
 * 手札を1行1枚に折り返す最小幅（判定はここから下の画面幅を対象にする）
 *
 * 反復4 §6.1・360px の実測（docs/superpowers/specs/
 * 2026-09-23-ashen-rampart-iteration7-stage1-360px.json）で、最悪ケースの
 * 開始手札（塔3枚）でも属性バッジ・2つ目の主要数値まで落とせば折り返しが
 * 解消することを確認した。最終レビュー Important I2 により、この簡略化は
 * DOM 自体からは削らず、この幅以下でだけ CSS で隠す（狭くない画面の情報量を
 * 削らない）。
 */
const HAND_NARROW_MAX_WIDTH = 480;

const Bar = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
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

const Cards = styled.div`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
`;

/** 手札の札の絵の大きさ（px）。狭い画面では札の幅を抑えるため縮める */
const HAND_ART_NARROW_PX = 28;

/**
 * 札のボタン。絵（左）と文字の列（右）の横並び
 *
 * 絵を名前の上に置くと札の高さ 50px（HAND_CARD_ROW_PX）に収まらないため、
 * 名前の左に置き、名前の行と数値の行の2行にまたがらせる（本人の選択 2026-12-04）。
 * 札の幅が絵の分（約40px）広がるのは承知の上。
 */
const Card = styled.button<{ $selected: boolean }>`
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  min-width: 112px;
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
 * 札の絵の置き場所。狭い画面では中の絵（CardArt）を外側から縮める
 *
 * CardArt 自身にメディアクエリを持たせると、デッキ構成・獲得の3択の絵まで縮む。
 */
const HandArt = styled.span`
  display: inline-flex;
  flex: none;

  @media (max-width: ${HAND_NARROW_MAX_WIDTH}px) {
    & > * {
      width: ${HAND_ART_NARROW_PX}px;
      height: ${HAND_ART_NARROW_PX}px;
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
 * 2つ目以降の主要数値（cardStatsOf の先頭以外）
 *
 * HAND_NARROW_MAX_WIDTH 以下でだけ隠す。DOM には常に出すため、
 * jsdom（メディアクエリを解釈しない）でも通常の描画として検査できる。
 */
const Stat = styled.span<{ $isSecondary?: boolean }>`
  @media (max-width: ${HAND_NARROW_MAX_WIDTH}px) {
    display: ${({ $isSecondary }) => ($isSecondary ? 'none' : 'inline')};
  }
`;

/** 属性バッジの並び。HAND_NARROW_MAX_WIDTH 以下でだけ隠す */
const Badges = styled.span`
  display: flex;
  gap: 4px;

  @media (max-width: ${HAND_NARROW_MAX_WIDTH}px) {
    display: none;
  }
`;

const CardSlot = styled.div`
  position: relative;
  display: flex;
  align-items: stretch;
  gap: 2px;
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
`;

interface Props {
  state: CombatState;
  selectedIndex: number | null;
  onSelect: (handIndex: number) => void;
  /** 手札から1枚捨てる。マナが足りない札にも到達できる唯一の手段 */
  onDiscard: (handIndex: number) => void;
  /** 溢れて失った札の名前。表示は呼び出し側が一定時間で消す */
  overflowNotice?: string;
}

export const HandArea: React.FC<Props> = ({
  state,
  selectedIndex,
  onSelect,
  onDiscard,
  overflowNotice,
}) => {
  const shortage = state.deck.hand
    .map((id) => getCardDefinition(id).cost - state.mana)
    .filter((diff) => diff > 0);
  const maxShortage = shortage.length > 0 ? Math.max(...shortage) : 0;
  /**
   * 「このままだと溢れる」と言えるのは、まだ引く札が残っているときだけ
   *
   * `runDraw`（step-tick.ts）は山札が空でもドローのタイマーを回し続けるため、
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
      <HandNoticeSlot overflowNotice={overflowNotice} willOverflow={willOverflow} maxShortage={maxShortage} />
      <Cards role="group" aria-label="手札">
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
                disabled={!affordable}
                onClick={() => onSelect(index)}
              >
                <HandArt>
                  <CardArt cardId={cardId} />
                </HandArt>
                <CardText>
                  <CardHead>{card.name}</CardHead>
                  <StatRow>
                    <span>コスト{card.cost}</span>
                    {cardStatsOf(cardId).map((stat, statIndex) => (
                      <Stat key={stat} $isSecondary={statIndex > 0}>
                        {stat}
                      </Stat>
                    ))}
                    {/* 狭い画面（HAND_NARROW_MAX_WIDTH 以下）では2つ目以降の数値とバッジを
                      CSS で隠す。DOM からは削らない（Important I2）。E2E の360px計測で
                      折り返しが解消することを確認する（Playwright はこの単体テストの対象外） */}
                    <Badges>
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
                onClick={() => onDiscard(index)}
              >
                ×
              </DiscardButton>
              {card.type === 'reactor' && (
                <CooldownBar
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
