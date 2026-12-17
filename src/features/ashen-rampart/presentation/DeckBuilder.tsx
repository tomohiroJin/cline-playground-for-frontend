/**
 * 灰燼の城壁 - デッキ構築（ブリーフィング）
 *
 * 構築で選べる16種（徴発は反復6で retired になり選べない）から DECK_SIZE 枚ちょうど、
 * 同名3枚まで。検証はドメインの validateDeck に委ね、
 * UI は結果を表示するだけにする（UI 側でだけ検証すると
 * 「テストは通るが UI で組めないデッキ」が生まれる）。
 *
 * **一覧に出すのは `BUILDABLE_CARD_IDS` に限る**（反復6 最終レビュー指摘 I6）。
 * `CARD_IDS`（retired も含む全種）を出すと、構築で選べないはずの徴発が
 * 一覧に表示され追加ボタンも押せてしまい、「開始」を押すまで理由が
 * 分からない体験になる。validateDeck が retired を弾くのは多層防御の
 * 内側であり、外側（UI で隠す）が実装されていて初めて機能する。
 *
 * 各カードに「効かない相手」を出すのは、読む量が多い画面で
 * 「何のために積むか」の手がかりを与えるため（設計書 §6.1）。
 *
 * 1行分の表示は DeckCardRow へ、シード欄は SeedField へ分割した
 * （反復7 段階1・反復1 から持ち越した「行数」minor の5回目）。
 */
import React, { useMemo, useRef, useState } from 'react';
import styled from 'styled-components';
import { BUILDABLE_CARD_IDS, DECK_SIZE, PRESET_DECKS } from '../domain/cards/card-pool';
import { countByCard, costCurve, validateDeck } from '../domain/cards/deck-builder';
import { DeckCardRow, Controls, StepButton } from './DeckCardRow';
import { SeedField } from './SeedField';
import { COLORS } from './theme';
import { HEADER_CLEARANCE } from './layout-constants';
import { deckRemainingText } from './deck-count-text';
import { RoutePreview } from './RoutePreview';
import { parseSeedText } from './seed-text';
import { createSeed } from '../application/use-cases/start-run';
import { previewExpeditionStages } from '../application/use-cases/preview-expedition';
import { createSeededRandom } from '../infrastructure/random/seeded-random';
import { MORE_CARDS_BELOW_TEXT } from './deck-footer';
import { DeckFooterBand, MoreBelowCue } from './DeckFooterBand';
import { useContentHiddenBelow } from './use-content-hidden-below';

/** シードが読めないときに開始できない理由（見える文字で出す） */
const SEED_INVALID_TEXT = 'シードを数字で入れてください';

const Layout = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  padding-top: ${HEADER_CLEARANCE};
  background: ${COLORS.dominant};
  color: ${COLORS.secondary};
`;

const Cards = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 8px;
`;

const StartButton = styled.button`
  min-height: 44px;
  padding: 0 16px;
  background: ${COLORS.opportunity};
  color: ${COLORS.dominant};
  border: none;
  border-radius: 4px;
  font-weight: 700;
  cursor: pointer;
  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
`;

const Errors = styled.ul`
  margin: 0;
  padding-left: 20px;
  color: ${COLORS.dangerText};
  font-size: 12px;
`;

const CurveList = styled.ul`
  display: flex;
  gap: 10px;
  list-style: none;
  margin: 0;
  padding: 0;
  font-size: 12px;
`;

interface Props {
  onStart: (cards: string[], seed: number) => void;
  /** 直前に組んだデッキ（再挑戦時に空から組み直させない。指摘4） */
  initialCards?: readonly string[];
  /** 直前の遠征で実際に使ったシード。欄には入れず、明示操作でだけ入れる */
  lastSeed?: number;
}

export const DeckBuilder: React.FC<Props> = ({ onStart, initialCards, lastSeed }) => {
  const [cards, setCards] = useState<string[]>(() => (initialCards ? [...initialCards] : []));
  const [seedText, setSeedText] = useState(() => String(createSeed()));
  const cardListRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const isMoreBelow = useContentHiddenBelow(cardListRef, footerRef);

  // 表示する3ステージと onStart に渡すシードは同じ parseSeedText を通す（ずれを塞ぐ）
  const parsedSeed = parseSeedText(seedText);
  const stages = useMemo(
    () => (parsedSeed === undefined ? undefined : previewExpeditionStages(parsedSeed, createSeededRandom)),
    [parsedSeed]
  );

  const counts = countByCard(cards);
  const validation = validateDeck(cards);
  const curve = costCurve(cards);

  const add = (id: string) => setCards((current) => [...current, id]);
  const remove = (id: string) =>
    setCards((current) => {
      const index = current.lastIndexOf(id);
      return index < 0 ? current : current.filter((_, i) => i !== index);
    });

  // シードが読めないと予告（3ステージ）が出せない。予告を見ずに始めさせない（設計書 §4.4）
  const isSeedValid = parsedSeed !== undefined;

  const start = () => {
    if (parsedSeed === undefined) return;
    onStart(cards, parsedSeed);
  };

  return (
    <Layout data-testid="ashen-rampart-deckbuilder-layout" data-header-clearance={HEADER_CLEARANCE}>
      <h2>デッキを組む</h2>
      <Controls>
        {Object.values(PRESET_DECKS).map((preset) => (
          <StepButton key={preset.id} type="button" onClick={() => setCards([...preset.cards])}>
            {preset.name} を読み込む
          </StepButton>
        ))}
      </Controls>

      <Cards ref={cardListRef} data-testid="deck-card-list">
        {BUILDABLE_CARD_IDS.map((id) => (
          <DeckCardRow
            key={id}
            cardId={id}
            count={counts.get(id) ?? 0}
            onAdd={() => add(id)}
            onRemove={() => remove(id)}
          />
        ))}
      </Cards>

      <DeckFooterBand ref={footerRef} data-testid="deck-footer">
        <MoreBelowCue data-testid="deck-more-below" aria-hidden="true" $shown={isMoreBelow}>
          {MORE_CARDS_BELOW_TEXT}
        </MoreBelowCue>
        <RoutePreview stages={stages} />
        <strong>
          {cards.length} / {DECK_SIZE}
        </strong>
        {/* デッキ全体の残り（設計書 §4.2）。札を足す・減らすたびに読み上げる */}
        <span data-testid="deck-remaining" aria-live="polite">
          {deckRemainingText(cards.length, DECK_SIZE)}
        </span>
        <CurveList aria-label="コスト曲線">
          {[...curve.entries()]
            .sort((a, b) => a[0] - b[0])
            .map(([cost, n]) => (
              <li key={cost}>
                コスト{cost}: {n}枚
              </li>
            ))}
        </CurveList>
        <SeedField value={seedText} onChange={setSeedText} lastSeed={lastSeed} />
        <StartButton type="button" disabled={!validation.isValid || !isSeedValid} onClick={start}>
          この構成で始める
        </StartButton>
      </DeckFooterBand>

      {(validation.errors.length > 0 || !isSeedValid) && (
        <Errors>
          {validation.errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
          {!isSeedValid && <li>{SEED_INVALID_TEXT}</li>}
        </Errors>
      )}
    </Layout>
  );
};
