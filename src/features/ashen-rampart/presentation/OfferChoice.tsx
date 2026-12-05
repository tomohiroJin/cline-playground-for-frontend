/**
 * 灰燼の城壁 - 獲得の3択（反復7 段階1・設計書 §3.2。強化の設計書 §5 で「強化」に）
 *
 * 3択は「持っている札のどれを強化するか」。`offer` は基の札の id で、選ぶと
 * デッキの同じ名前の札すべてが強化した札（`<基の id>+`）に置き換わる。
 * ボタンの中には強化後の絵（金の縁と星）と「強化前 → 強化後」の数値の行を出す。
 * **説明文は出さない**（基の説明は強化前の数値のままなので、行と食い違う）。
 *
 * **辞退ボタンは出さない。** `declineOffer` は較正で「獲得しない腕」を回すための
 * 遷移で、UI には出さない契約になっている（expedition-state.ts）。
 * 候補が0枚のときは useExpedition が自動で辞退するので、ここへは来ない。
 */
import React, { useState } from 'react';
import styled from 'styled-components';
import { getCardDefinition } from '../domain/cards/card-pool';
import { upgradedIdOf } from '../domain/cards/card-upgrade';
import { CardArt } from './CardArt';
import { upgradeDiffOf } from './upgrade-diff';
import { COLORS } from './theme';

const Panel = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
`;

const Choices = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 8px;
`;

const Choice = styled.button`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-height: 44px;
  padding: 12px;
  text-align: left;
  background: transparent;
  color: ${COLORS.secondary};
  border: 1px solid ${COLORS.secondary};
  border-radius: 4px;
  cursor: pointer;
  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
`;

const DiffList = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;

/** ボタンの名前（読み上げ・E2E が引く名前）。例「弩砲を強化」 */
export const offerButtonLabel = (cardId: string): string => `${getCardDefinition(cardId).name}を強化`;

export const OfferChoice: React.FC<{ offer: readonly string[]; onChoose: (cardId: string) => void }> = ({
  offer,
  onChoose,
}) => {
  // 1枚選んだ後は全ボタンを無効にする（PR #211 Fix A）。二重クリックで
  // acquire が再描画前に2回呼ばれると card_upgraded の記録・chooseAcquisition が
  // 二重に走るため、LevyChoice と同じ考え方でUI側からも二重送信の経路を断つ
  const [isChosen, setIsChosen] = useState(false);

  return (
    <Panel aria-labelledby="ashen-rampart-offer-heading">
      <h2 id="ashen-rampart-offer-heading">強化する札を1つ選ぶ（同じ名前の札すべてが強くなる）</h2>
      <Choices>
        {offer.map((cardId) => {
          const upgradedId = upgradedIdOf(cardId);
          const upgraded = getCardDefinition(upgradedId);
          return (
            <Choice
              key={cardId}
              type="button"
              aria-label={offerButtonLabel(cardId)}
              disabled={isChosen}
              onClick={() => {
                setIsChosen(true);
                onChoose(cardId);
              }}
            >
              <span>
                <CardArt cardId={upgradedId} /> <strong>{upgraded.name}</strong> コスト{upgraded.cost}
              </span>
              <DiffList>
                {upgradeDiffOf(cardId).map((row) => (
                  <li key={row.label}>
                    {row.label} {row.before} → {row.after}
                  </li>
                ))}
              </DiffList>
            </Choice>
          );
        })}
      </Choices>
    </Panel>
  );
};
