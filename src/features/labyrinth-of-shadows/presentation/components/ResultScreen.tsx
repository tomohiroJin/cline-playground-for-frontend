import React, { useState, useEffect } from 'react';
import { CONTENT } from '../../domain/content';
import type { PlayStats, ScoreBreakdown } from '../../domain/types';
import { ShareButton } from '../../../../shared/components/ShareButton';
import {
  Overlay,
  StoryText,
  StoryMain,
  StoryActions,
  ResultDetails,
  ResultPanel,
  ControlBtn,
} from '../styles/game.styles';

/** 結果画面に出す1プレイの記録 */
export interface ResultData {
  score: number;
  time: number;
  stats?: PlayStats;
  /** 脱出したときだけある */
  breakdown?: ScoreBreakdown;
}

interface ResultScreenProps extends Partial<ResultData> {
  type: keyof typeof CONTENT.stories;
  onDone: () => void;
  /** 同じ難易度でもう1回。物語の途中でも押せる */
  onRetry?: () => void;
  /** 遊んだ難易度の名前 */
  difficultyLabel?: string;
  highScore?: number;
}

/** 内訳の行。脱出できなかったときは加点が無いので、回数だけを出す */
const detailRows = (stats: PlayStats, breakdown?: ScoreBreakdown): [string, string][] => {
  const spotted = `発見 ${stats.spotted}回`;
  const hits = `被弾 ${stats.hits}回`;
  const stones: [string, string] = ['使った小石', `${stats.stonesUsed}個`];
  if (!breakdown) {
    return [['発見された', `${stats.spotted}回`], ['被弾', `${stats.hits}回`], stones];
  }
  const plus = (n: number) => `+${n.toLocaleString()}`;
  return [
    ['鍵など', plus(breakdown.explore)],
    ['脱出', plus(breakdown.clear)],
    ['残り時間', plus(breakdown.time)],
    ['残りライフ', plus(breakdown.lives)],
    [stats.hits === 0 ? '無傷' : hits, plus(breakdown.noDamage)],
    [stats.spotted === 0 ? '未発見' : spotted, plus(breakdown.stealth)],
    ['難易度の倍率', `×${breakdown.multiplier}`],
    stones,
  ];
};

export const ResultScreen: React.FC<ResultScreenProps> = ({
  type,
  onDone,
  onRetry,
  difficultyLabel,
  score,
  time,
  stats,
  breakdown,
  highScore,
}) => {
  const [idx, setIdx] = useState(0);
  const [ready, setReady] = useState(false);
  const lines = CONTENT.stories[type] || CONTENT.stories.intro;

  useEffect(() => {
    const t = setTimeout(
      () => (idx < lines.length - 1 ? setIdx(i => i + 1) : setReady(true)),
      1800
    );
    return () => clearTimeout(t);
  }, [idx, lines.length]);

  /** 導入ではゲームへ進み、終わりの物語では文だけを飛ばして結果を出す */
  const skipStory = () => {
    if (type === 'intro') {
      onDone();
      return;
    }
    setIdx(lines.length - 1);
    setReady(true);
  };

  return (
    <Overlay>
      <StoryMain>
        <div style={{ maxWidth: '36rem', textAlign: 'center', padding: '0 2rem' }}>
          {lines.slice(0, idx + 1).map((text, i) => (
            <StoryText key={i} $active={i === idx}>
              {text}
            </StoryText>
          ))}
        </div>

        {type !== 'intro' && ready && (
          <ResultPanel>
            <h3
              style={{
                color: type === 'victory' ? '#facc15' : '#ef4444',
                fontSize: '1.25rem',
                fontWeight: 'bold',
                marginBottom: '1rem',
              }}
            >
              {type === 'victory' ? '🏆 クリア結果' : '💀 結果'}
            </h3>
            <div
              style={{
                display: 'flex',
                gap: '2rem',
                color: 'white',
                justifyContent: 'center',
                marginBottom: '1rem',
              }}
            >
              <div style={{ textAlign: 'center' }}>
                <div
                  style={{
                    fontSize: '1.875rem',
                    fontWeight: 'bold',
                    color: type === 'victory' ? '#facc15' : 'white',
                  }}
                >
                  {(score || 0).toLocaleString()}
                </div>
                <div style={{ fontSize: '0.875rem', color: '#9ca3af' }}>スコア</div>
              </div>
              {type === 'victory' && (
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '1.875rem', fontWeight: 'bold', color: '#22d3ee' }}>
                    {time || 0}秒
                  </div>
                  <div style={{ fontSize: '0.875rem', color: '#9ca3af' }}>クリアタイム</div>
                </div>
              )}
            </div>
            {stats && (
              <ResultDetails aria-label="スコアの内訳">
                {detailRows(stats, breakdown).map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </ResultDetails>
            )}
            {highScore !== undefined && (
              <div style={{ color: '#fbbf24', fontSize: '1rem', marginBottom: '1rem' }}>
                HIGH SCORE: {highScore.toLocaleString()}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <ShareButton
                text={`Labyrinth of Shadowsを${type === 'victory' ? 'クリア！' : 'プレイ！'} スコア: ${score}点`}
                hashtags={['LabyrinthOfShadows', 'GamePlatform']}
              />
            </div>
          </ResultPanel>
        )}
      </StoryMain>

      <StoryActions>
        {(type === 'intro' || !ready) && (
          <ControlBtn onClick={skipStory} style={{ width: 'auto', padding: '0.75rem 1.5rem' }}>
            スキップ
          </ControlBtn>
        )}
        {onRetry && (
          <ControlBtn
            onClick={onRetry}
            style={{ width: 'auto', padding: '0.75rem 1.5rem', backgroundColor: '#15803d', borderColor: '#22c55e' }}
          >
            {`🔁 もう1回（${difficultyLabel}）`}
          </ControlBtn>
        )}
        {ready && (
          <ControlBtn
            onClick={onDone}
            style={{
              width: 'auto',
              padding: '0.75rem 2rem',
              backgroundColor: '#b91c1c',
              borderColor: '#ef4444',
            }}
          >
            {type === 'intro' ? '🎮 ゲーム開始' : '🏠 タイトルへ'}
          </ControlBtn>
        )}
      </StoryActions>
    </Overlay>
  );
};
