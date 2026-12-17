/**
 * 灰燼の城壁 - ゲーム画面
 *
 * 「構築 ⇄ 遠征」の2画面を遷移する（反復7 段階1・設計書 §3.2）。
 * 反復6 までの単発ランは遠征に置き換えた。遠征の中の遷移
 * （ブリーフィング・ステージ・獲得・結果）は ExpeditionView が持つ。
 *
 * **遠征は `attempt` を key にして毎回作り直す。** 「デッキを組み直す」で
 * 前の遠征のフック（ログの記録済み集合・ステージの状態）が残らないようにする。
 */
import React, { useState } from 'react';
import { DeckBuilder } from './DeckBuilder';
import { ExpeditionView } from './ExpeditionView';
import { HEADER_CLEARANCE } from './layout-constants';
import { readSeedFromUrl } from './url-seed';

export { HEADER_CLEARANCE };

type Phase = 'building' | 'expedition';

export const AshenRampartGame: React.FC = () => {
  const [phase, setPhase] = useState<Phase>('building');
  const [cards, setCards] = useState<string[]>([]);
  const [seed, setSeed] = useState<number>(0);
  // URL の ?seed=（画面に出ない入口）。使うのは最初の遠征だけで、組み直し後は自動で決める
  const [urlSeed] = useState<number | undefined>(() => readSeedFromUrl(window.location.search));
  const [attempt, setAttempt] = useState(0);

  const beginExpedition = (nextSeed: number): void => {
    setSeed(nextSeed);
    setAttempt((current) => current + 1);
    setPhase('expedition');
  };

  const handleBuilderStart = (chosenCards: string[], chosenSeed: number): void => {
    setCards(chosenCards);
    beginExpedition(chosenSeed);
  };

  if (phase === 'building') {
    // デッキは引き継ぐ（20枚を毎回組み直させない）。シードはマウントごとに新しく決まる（DeckBuilder）
    return (
      <DeckBuilder
        onStart={handleBuilderStart}
        initialCards={cards}
        initialSeed={attempt === 0 ? urlSeed : undefined}
      />
    );
  }
  return (
    <ExpeditionView
      key={attempt}
      cards={cards}
      seed={seed}
      onRebuild={() => setPhase('building')}
    />
  );
};
