import React from 'react';
import {
  TutorialLayer,
  TutorialStep,
  TutorialTitle,
  TutorialBody,
  TutorialAction,
  TryBoard,
  TryCell,
} from './styles';
import { LANES } from '../../domain/game-config';
import { TUTORIAL_DANGER_LANE, TUTORIAL_TRY_STEP } from '../ui-config';

/** 試す盤面の行数（最後の行が自分の位置） */
const TRY_ROWS = 3;

interface Props {
  active: boolean;
  step: number;
  /** 「回避せよ」で試している位置 */
  lane: number;
  onNext?: () => void;
  onBack?: () => void;
}

// チュートリアルの4ステップ定義
const STEPS = [
  {
    title: '予告を読め',
    body: '上から警告が降りてくる。\n長いほど早く気づける。\nレーン上部の予告段数を確認しよう。',
  },
  {
    title: '回避せよ',
    body: '◀▶ でレーン移動。\n╳ が落ちてくるレーンから逃げろ。',
  },
  {
    title: '倍率とスコア',
    body: '高倍率レーンで回避 = 高得点。\nリスクとリターンのバランスが鍵。\n×1 / ×2 / ×4 を見極めろ。',
  },
  {
    title: 'ビルドを構築',
    body: 'ステージクリアでパーク獲得。\nBUFF で強化、RISK で高倍率。\n組み合わせが戦略を決める。',
  },
];

// チュートリアル画面（4ステップ）
const TutorialScreen: React.FC<Props> = ({ active, step, lane, onNext, onBack }) => {
  const s = STEPS[step] ?? STEPS[0];
  const trying = step === TUTORIAL_TRY_STEP;
  const inDanger = lane === TUTORIAL_DANGER_LANE;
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
      <TutorialAction $selected={!(trying && inDanger)} onClick={onNext}>
        ● {isLast ? 'START' : 'NEXT'}
      </TutorialAction>
      <TutorialAction onClick={onBack}>
        ◁ BACK
      </TutorialAction>
    </TutorialLayer>
  );
};

export default TutorialScreen;
