import React, { useState } from 'react';
import { markTutorialCompleted } from '../../infrastructure/storage/tutorial-storage';
import { StartButton } from '../styles';

type TutorialStep = {
  title: string;
  description: string;
  icon: string;
  details?: string[];
};

// チュートリアルステップ定義
const STEPS: TutorialStep[] = [
  {
    title: 'マレットを動かそう',
    description: '画面をタッチまたはマウスでマレット（下の青い丸）を操作します',
    icon: '👆',
  },
  {
    title: 'パックを打ち返そう',
    description: 'パック（白い丸）をマレットで弾いて相手のゴールに入れましょう',
    icon: '🏒',
  },
  {
    title: 'ゴールを決めよう',
    description: '画面上部の相手ゴールにパックを入れると得点！先に目標スコアに達した方が勝ちです',
    icon: '🎯',
  },
  {
    title: 'アイテムを活用しよう',
    description: 'アイテムは、入ったゴールの側の人に効果が付きます。自分のゴール（下）へ入れて受け取り、相手のゴール（上）へは渡さないようにしましょう。🔒 は勝つと解放されます（条件はタイトル画面）',
    icon: '⚡',
    details: [
      '◆ Split: パックが3つに分裂',
      '⚡ Speed: 速度変化ゾーン発生',
      '👻 Hide: 打ったパックが一瞬見えなくなる（相手も使う）',
      '🔒 Shield: ゴール前にバリア（1回防御）',
      '🔒 Magnet: パックを引き寄せる磁力',
      '🔒 Big: マレットが1.5倍に拡大',
    ],
  },
  {
    title: 'フィールドを選ぼう',
    description: '6種類のフィールドにはそれぞれ特徴があります。勝利数で新しいフィールドが解放されます！',
    icon: '🗺',
    details: [
      'Original: シンプルな基本フィールド（初期解放）',
      'Wide: ゴールが広い（初期解放）',
      '🔒 Pillars: 中央に障害物の柱（3勝で解放）',
      '🔒 Zigzag: ジグザグ配置の障害物（5勝で解放）',
      '🔒 Fortress: 破壊可能な壁でゴールを防御（8勝で解放）',
      '🔒 Bastion: 大量の破壊可能ブロック（12勝で解放）',
    ],
  },
  {
    title: 'ゲーム中の操作',
    description: '便利な機能を使いこなしましょう',
    icon: '🎮',
    details: [
      'WASD / 矢印キー: キーボードでマレット操作',
      'Escape / P キー: ポーズ（一時停止）',
      '連続得点でコンボ発動！',
      'フィーバーモード: 一定時間得点なしでパック増加',
      '相手ごとに打ち返す角度と反応の速さが違う（フリー対戦の相手選びに表示）',
      '連勝/連敗で難易度変更を提案',
    ],
  },
];

type TutorialProps = {
  onComplete: () => void;
  isHelp?: boolean;
};

export const Tutorial: React.FC<TutorialProps> = ({ onComplete, isHelp = false }) => {
  const [step, setStep] = useState(0);
  const currentStep = STEPS[step];

  const handleNext = () => {
    if (step < STEPS.length - 1) {
      setStep(step + 1);
    } else {
      if (!isHelp) markTutorialCompleted();
      onComplete();
    }
  };

  const handleSkip = () => {
    if (!isHelp) markTutorialCompleted();
    onComplete();
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0, 0, 0, 0.8)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '20px',
    }}>
      <div style={{
        background: 'rgba(13, 17, 23, 0.95)',
        borderRadius: '16px',
        padding: '40px',
        maxWidth: '420px',
        width: '100%',
        textAlign: 'center',
        border: '1px solid rgba(0, 210, 255, 0.3)',
        maxHeight: '80vh',
        overflowY: 'auto',
      }}>
        <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>{currentStep.icon}</div>
        <h2 style={{ color: 'var(--accent-color)', fontSize: '1.3rem', marginBottom: '0.5rem' }}>
          {currentStep.title}
        </h2>
        <p style={{ color: '#aaa', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: currentStep.details ? '1rem' : '2rem' }}>
          {currentStep.description}
        </p>
        {currentStep.details && (
          <div style={{
            textAlign: 'left',
            background: 'rgba(0, 0, 0, 0.3)',
            borderRadius: '8px',
            padding: '12px',
            marginBottom: '1.5rem',
          }}>
            {currentStep.details.map((detail, i) => (
              <div key={i} style={{ color: '#ccc', fontSize: '0.8rem', lineHeight: 1.8, paddingLeft: '4px' }}>
                {detail}
              </div>
            ))}
          </div>
        )}

        {/* ステップインジケーター（クリックで移動可能） */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '1.5rem' }}>
          {STEPS.map((_, i) => (
            <div
              key={i}
              onClick={() => setStep(i)}
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                background: i === step ? 'var(--accent-color)' : 'rgba(255, 255, 255, 0.2)',
                transition: 'background 0.2s',
                cursor: 'pointer',
              }}
            />
          ))}
        </div>

        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
          <button
            onClick={handleSkip}
            style={{
              background: 'none',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              color: '#888',
              padding: '10px 20px',
              borderRadius: '25px',
              cursor: 'pointer',
            }}
          >
            スキップ
          </button>
          {step > 0 && (
            <button
              onClick={() => setStep(step - 1)}
              style={{
                background: 'none',
                border: '1px solid rgba(0, 210, 255, 0.3)',
                color: 'var(--accent-color)',
                padding: '10px 20px',
                borderRadius: '25px',
                cursor: 'pointer',
              }}
            >
              戻る
            </button>
          )}
          <StartButton onClick={handleNext} style={{ marginTop: 0 }}>
            {step < STEPS.length - 1 ? '次へ' : isHelp ? '閉じる' : 'はじめる'}
          </StartButton>
        </div>
      </div>
    </div>
  );
};
