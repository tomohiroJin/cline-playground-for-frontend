import React from 'react';
import {
  TutorialLayer,
  TutorialStep,
  TutorialTitle,
  TutorialBody,
  TutorialAction,
  TryBoard,
  TryCell,
  BetRow,
  BetCard,
  BetMult,
} from './styles';
import { LANES } from '../../domain/game-config';
import { TUTORIAL_BETS, TUTORIAL_BET_STEP, TUTORIAL_DANGER_LANE, TUTORIAL_TRY_STEP } from '../ui-config';

/** 試す盤面の行数（最後の行が自分の位置） */
const TRY_ROWS = 3;

interface Props {
  active: boolean;
  step: number;
  /** 「回避せよ」で試している位置 */
  lane: number;
  /** 待つレーンの問いで選んだ番号。選ぶ前は undefined */
  bet?: number;
  onBet?: (index: number) => void;
  onNext?: () => void;
  onBack?: () => void;
}

// チュートリアルの4ステップ定義
const STEPS = [
  {
    title: '予告を読め',
    body: '╳ が上から降りてくる。\n「予告8」は判定の8段前から、\n「予告2」は2段前から光る。\n列の短い線が、光り始める所。',
  },
  {
    title: '回避せよ',
    body: '◀▶ でレーン移動。\n╳ が落ちてくるレーンから逃げろ。',
  },
  {
    title: 'どちらで待つ？',
    body: '×4 は予告2段、×1 は予告8段。\n◀▶ で選ぼう。',
  },
  {
    title: 'ビルドを構築',
    body: 'ステージクリアでパーク獲得。\nBUFF で強化、RISK で高倍率。\n組み合わせが戦略を決める。',
  },
];

// チュートリアル画面（4ステップ）
const TutorialScreen: React.FC<Props> = ({ active, step, lane, bet, onBet, onNext, onBack }) => {
  const s = STEPS[step] ?? STEPS[0];
  const trying = step === TUTORIAL_TRY_STEP;
  const inDanger = lane === TUTORIAL_DANGER_LANE;
  const betting = step === TUTORIAL_BET_STEP;
  const blocked = betting ? bet === undefined : trying && inDanger;
  const isLast = step >= STEPS.length - 1;

  return (
    <TutorialLayer $active={active}>
      <TutorialStep>TUTORIAL [{step + 1}/{STEPS.length}]</TutorialStep>
      <TutorialTitle>── {s.title} ──</TutorialTitle>
      <TutorialBody>
        {s.body.split('\n').map((line, i) => (
          <React.Fragment key={i}>
            {line}
            {i < s.body.split('\n').length - 1 && <br />}
          </React.Fragment>
        ))}
      </TutorialBody>
      {trying && (
        <>
          <TryBoard>
            {Array.from({ length: TRY_ROWS * LANES.length }, (_, i) => {
              const col = i % LANES.length;
              const isPlayerRow = i >= (TRY_ROWS - 1) * LANES.length;
              return isPlayerRow ? (
                <TryCell key={i} $on={col === lane}>●</TryCell>
              ) : (
                <TryCell key={i} $on={col === TUTORIAL_DANGER_LANE}>╳</TryCell>
              );
            })}
          </TryBoard>
          <TutorialBody>
            {inDanger ? 'いまの場所は危険！ ◀▶ で隣へ動こう' : '回避成功！ ● で次へ'}
          </TutorialBody>
        </>
      )}
      {betting && (
        <>
          <BetRow>
            {TUTORIAL_BETS.map(({ mult, forecast }, i) => (
              <BetCard key={mult} $selected={i === bet} onClick={() => onBet?.(i)}>
                <BetMult>×{mult}</BetMult>
                予告{forecast}
              </BetCard>
            ))}
          </BetRow>
          {bet !== undefined && (
            <TutorialBody style={{ whiteSpace: 'pre-line' }}>
              {TUTORIAL_BETS[bet].note}
              {'\n'}先に安全な方で待ち、落ちないと{'\n'}読んだら ×4 へ飛び込む手もある。
            </TutorialBody>
          )}
        </>
      )}
      <TutorialAction $selected={!blocked} onClick={onNext}>
        ● {isLast ? 'START' : 'NEXT'}
      </TutorialAction>
      <TutorialAction onClick={onBack}>
        ◁ BACK
      </TutorialAction>
    </TutorialLayer>
  );
};

export default TutorialScreen;
