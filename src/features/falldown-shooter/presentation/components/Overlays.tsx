// オーバーレイ画面コンポーネント群

import React, { useState, useEffect, ReactNode } from 'react';
import { ShareButton } from '../../../../shared/components/ShareButton';
import type { ParticleData, Difficulty, RunStats } from '../../domain/types';
import { CONFIG, CONTROL_HELP, EFFECT, DEMO_SLIDES, GAME_TITLE } from '../../domain/constants';
import { stageDomain } from '../../domain/stage';
import { uid, pick } from '../../domain/utils';
import { DifficultySelector } from './DifficultySelector';
import {
  OverlayContainer,
  OverlayContent,
  OverlayTitle,
  OverlayText,
  Button,
  ControlList,
  StatList,
  DemoContainer,
  DemoContent,
  DemoTitle,
  DemoDot,
} from '../FalldownShooterPage.styles';

const OverlayComponent: React.FC<{ children: ReactNode }> = ({ children }) => (
  <OverlayContainer>
    <OverlayContent>{children}</OverlayContent>
  </OverlayContainer>
);

/** スコア表示 + シェア + ボタン群の共通部分 */
const ScoreOverlay: React.FC<{
  title: string;
  titleColor: string;
  score: number;
  stage?: number;
  stats?: RunStats;
  shareText: string;
  primaryLabel: string;
  onPrimary: () => void;
  onEndless?: () => void;
  onTitle: () => void;
  onRanking?: () => void;
  children?: ReactNode;
}> = ({ title, titleColor, score, stage, stats, shareText, primaryLabel, onPrimary, onEndless, onTitle, onRanking, children }) => (
  <OverlayComponent>
    {children}
    <OverlayTitle $color={titleColor}>{title}</OverlayTitle>
    <OverlayText $color="white">Score: {score}</OverlayText>
    {stats && <ResultStats stage={stage} stats={stats} />}
    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
      <ShareButton
        text={shareText}
        hashtags={[GAME_TITLE.replace(' ', ''), 'GamePlatform']}
      />
    </div>
    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
      {onEndless && <Button onClick={onEndless}>エンドレスへ</Button>}
      <Button onClick={onPrimary} $variant={onEndless ? 'secondary' : 'primary'}>
        {primaryLabel}
      </Button>
      <Button onClick={onTitle} $variant="secondary">
        Title
      </Button>
      {onRanking && (
        <Button onClick={onRanking} $variant="secondary">
          🏆
        </Button>
      )}
    </div>
  </OverlayComponent>
);

export const StartScreen: React.FC<{
  onStart: () => void;
  difficulty: Difficulty;
  onDifficultyChange: (d: Difficulty) => void;
  onRanking: () => void;
}> = ({ onStart, difficulty, onDifficultyChange, onRanking }) => (
  <OverlayComponent>
    <OverlayTitle $color="#22d3ee">{GAME_TITLE}</OverlayTitle>
    <OverlayText>
      撃ったマスは低い列へ落ちる。
      <br />
      穴を埋めてラインを揃えよう！
    </OverlayText>
    <ControlList>
      {CONTROL_HELP.map(({ action, label, note }) => (
        <React.Fragment key={action}>
          <dt>{action}</dt>
          <dd>{label}</dd>
          <dd>
            <small>{note}</small>
          </dd>
        </React.Fragment>
      ))}
    </ControlList>
    <OverlayText>移動と射撃は、画面のボタンでも長押しできます</OverlayText>
    <DifficultySelector selected={difficulty} onSelect={onDifficultyChange} />
    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
      <Button onClick={onStart}>Start</Button>
      <Button onClick={onRanking} $variant="secondary">
        🏆
      </Button>
    </div>
  </OverlayComponent>
);

/** クリア画面。次のステージの性質を予告する */
export const ClearScreen: React.FC<{ stage: number; onNext: () => void; onTitle?: () => void }> = ({
  stage,
  onNext,
  onTitle,
}) => (
  <OverlayComponent>
    <OverlayTitle $color="#4ade80">🎉 Stage {stage} Clear!</OverlayTitle>
    <OverlayText>
      次は {stageDomain.getLinesNeeded(stage + 1)} ライン
      <br />
      {stageDomain.getRule(stage + 1).name}
    </OverlayText>
    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
      <Button onClick={onNext}>Next</Button>
      {stageDomain.isEndless(stage) && onTitle && (
        <Button onClick={onTitle} $variant="secondary">
          記録してやめる
        </Button>
      )}
    </div>
  </OverlayComponent>
);

/** 結果の内訳。1回の遊び（開始から終わりまで）の合計を出す */
const ResultStats: React.FC<{ stage?: number; stats: RunStats }> = ({ stage, stats }) => {
  const minutes = Math.floor(stats.seconds / 60);
  const seconds = String(stats.seconds % 60).padStart(2, '0');
  const items: [string, string][] = [
    ...(stage ? [['到達ステージ', String(stage)] as [string, string]] : []),
    ['消したライン', String(stats.lines)],
    ['撃ち落とし', `${stats.shotCells}マス`],
    ['最大コンボ', String(stats.maxCombo)],
    ['時間', `${minutes}:${seconds}`],
  ];
  return (
    <StatList aria-label="結果の内訳">
      {items.map(([label, value]) => (
        <React.Fragment key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </React.Fragment>
      ))}
    </StatList>
  );
};

export const GameOverScreen: React.FC<{
  score: number;
  stage?: number;
  stats?: RunStats;
  onRetry: () => void;
  onTitle: () => void;
  onRanking?: () => void;
}> = ({ score, stage, stats, onRetry, onTitle, onRanking }) => (
  <ScoreOverlay
    title="Game Over"
    titleColor="#ef4444"
    score={score}
    stage={stage}
    stats={stats}
    shareText={`${GAME_TITLE}で${score}点を獲得しました！`}
    primaryLabel="Retry"
    onPrimary={onRetry}
    onTitle={onTitle}
    onRanking={onRanking}
  />
);

export const Fireworks: React.FC = () => {
  const fw = EFFECT.fireworks;
  const [particles, setParticles] = useState<ParticleData[]>(() => {
    return Array(fw.count)
      .fill(0)
      .flatMap(() => {
        const cx = 30 + Math.random() * 40;
        const cy = 25 + Math.random() * 20;
        return Array(fw.particlesPerBurst)
          .fill(0)
          .map((_, i) => {
            const angle = (Math.PI * 2 * i) / fw.particlesPerBurst;
            const speed = 1.5 + Math.random();
            return {
              id: uid(Math.random),
              x: cx,
              y: cy,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              color: pick(Math.random, [...fw.colors]),
              life: 1,
            };
          });
      });
  });

  useEffect(() => {
    const interval = setInterval(() => {
      setParticles(p =>
        p
          .map(pt => ({
            ...pt,
            x: pt.x + pt.vx * fw.velocityScale,
            y: pt.y + pt.vy * fw.velocityScale,
            vy: pt.vy + fw.gravity,
            life: pt.life - fw.lifeLoss,
          }))
          .filter(pt => pt.life > 0)
      );
    }, fw.updateInterval);

    return () => clearInterval(interval);
  }, [fw]);

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {particles.map(p => (
        <div
          key={p.id}
          style={{
            position: 'absolute',
            borderRadius: '9999px',
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: 5,
            height: 5,
            backgroundColor: p.color,
            opacity: p.life,
            transform: 'translate(-50%, -50%)',
          }}
        />
      ))}
    </div>
  );
};

export const EndingScreen: React.FC<{
  score: number;
  stage?: number;
  stats?: RunStats;
  /** 押すと、点を引き継いで続きのステージへ進む */
  onEndless?: () => void;
  onRetry: () => void;
  onTitle: () => void;
  onRanking?: () => void;
}> = ({ score, stage, stats, onEndless, onRetry, onTitle, onRanking }) => (
  <ScoreOverlay
    title="🎊 Clear! 🎊"
    titleColor="#facc15"
    score={score}
    stage={stage}
    stats={stats}
    shareText={`${GAME_TITLE}をクリア！スコア: ${score}点`}
    primaryLabel="Again"
    onPrimary={onRetry}
    onEndless={onEndless}
    onTitle={onTitle}
    onRanking={onRanking}
  >
    <Fireworks />
  </ScoreOverlay>
);

export const DemoScreen: React.FC<{ onDismiss: () => void }> = ({ onDismiss }) => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(
      () => setIndex(i => (i + 1) % DEMO_SLIDES.length),
      CONFIG.demo.slideInterval
    );
    return () => clearInterval(id);
  }, []);

  const slide = DEMO_SLIDES[index];

  return (
    <DemoContainer onClick={onDismiss} onMouseMove={onDismiss} onTouchStart={onDismiss}>
      <DemoContent>
        <DemoTitle>{slide.title}</DemoTitle>
        <div style={{ marginBottom: '1.5rem' }}>
          {slide.content.map((line, i) => (
            <p key={i} style={{ color: 'white', fontSize: '0.875rem', marginBottom: '0.5rem' }}>
              {line}
            </p>
          ))}
        </div>
        <div
          style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginBottom: '1rem' }}
        >
          {DEMO_SLIDES.map((_, i) => (
            <DemoDot key={i} $active={i === index} />
          ))}
        </div>
        <p style={{ color: '#6b7280', fontSize: '0.75rem' }}>タップまたはマウス移動で戻る</p>
      </DemoContent>
    </DemoContainer>
  );
};
