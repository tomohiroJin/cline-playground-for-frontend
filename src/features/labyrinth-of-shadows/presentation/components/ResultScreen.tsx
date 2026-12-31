import React, { useState, useEffect } from 'react';
import { CONTENT } from '../../domain/content';
import { JOURNAL } from '../../domain/journal-text';
import type { HitCause, PlayStats, ScoreBreakdown } from '../../domain/types';
import { ShareButton } from '../../../../shared/components/ShareButton';
import { Backdrop } from '../three/backdrop/Backdrop';
import {
  ChapterCard,
  ChapterHeading,
  Glare,
  StoryLine,
  StoryMain,
  StoryActions,
  StoryStage,
  ResultDetails,
  ResultPanel,
  ControlBtn,
} from '../styles/game.styles';

type StoryType = keyof typeof CONTENT.stories;

/** 結果画面に出す1プレイの記録 */
export interface ResultData {
  score: number;
  time: number;
  stats?: PlayStats;
  /** 最後に触れられた理由 */
  hitCause?: HitCause;
  /** 脱出したときだけある */
  breakdown?: ScoreBreakdown;
}

interface ResultScreenProps extends Partial<ResultData> {
  type: StoryType;
  onDone: () => void;
  /** 同じ難易度でもう1回。物語の途中でも押せる */
  onRetry?: () => void;
  /** 遊んだ難易度の名前 */
  difficultyLabel?: string;
  highScore?: number;
  /** これまでに見つけた手記の枚数。そろっていると、結末に一文が加わる */
  notesFound?: number;
  /** 章の題字が出るとき */
  onChapterCard?: () => void;
}

/** 1行を見せる時間と、章の題字を見せる時間（ms） */
const LINE_DURATION = 2800;
const CARD_DURATION = 6000;
/** 扉の先の光。行ごとのまぶしさ */
const GLARE_BY_LINE = [0.25, 0.92];

const storyLines = (type: StoryType, notesFound: number): readonly string[] =>
  type === 'victory' && notesFound >= JOURNAL.length
    ? [...CONTENT.stories.victory, CONTENT.allNotesLine]
    : CONTENT.stories[type];

/** 内訳の行。脱出できなかったときは加点が無いので、回数だけを出す */
const detailRows = (stats: PlayStats, breakdown?: ScoreBreakdown): [string, string][] => {
  const spotted = `発見 ${stats.spotted}回`;
  const hits = `被弾 ${stats.hits}回`;
  const tricks: [string, string][] = [['やり過ごした影', `${stats.evaded}回`], ['使った小石', `${stats.stonesUsed}個`]];
  if (!breakdown) {
    return [['発見された', `${stats.spotted}回`], ['被弾', `${stats.hits}回`], ...tricks];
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
    ...tricks,
  ];
};

const HEADINGS: Record<Exclude<StoryType, 'intro'>, string> = {
  victory: `${CONTENT.chapter.number}　${CONTENT.chapter.title}　了 ── つづく`,
  gameover: '影に、捕まった',
  timeout: '迷宮に、埋もれた',
};

/** 次に試すこと。脱出できなかったときに1行だけ出す */
const chooseLesson = (type: StoryType, cause?: HitCause): string | undefined => {
  if (type === 'timeout') return CONTENT.lessons.timeout;
  return type === 'gameover' && cause ? CONTENT.lessons[cause] : undefined;
};

const Figure: React.FC<{ value: string; label: string }> = ({ value, label }) => (
  <div style={{ textAlign: 'center' }}>
    <div style={{ fontSize: '1.875rem', fontWeight: 'bold', color: '#f0d9a8' }}>{value}</div>
    <div style={{ fontSize: '0.875rem', color: '#9ca3af' }}>{label}</div>
  </div>
);

type ResultSummaryProps = Pick<ResultScreenProps, 'score' | 'time' | 'stats' | 'hitCause' | 'breakdown' | 'highScore' | 'notesFound'> & {
  type: Exclude<StoryType, 'intro'>;
};

const ResultSummary: React.FC<ResultSummaryProps> = ({ type, score = 0, time = 0, stats, hitCause, breakdown, highScore, notesFound = 0 }) => (
  <>
    <ChapterHeading>{HEADINGS[type]}</ChapterHeading>
    {chooseLesson(type, hitCause) && (
      <p style={{ color: '#f0d9a8', margin: '0 auto 1rem', maxWidth: '34rem', textAlign: 'center', lineHeight: 1.7 }}>
        {chooseLesson(type, hitCause)}
      </p>
    )}
    <ResultPanel>
      <div style={{ display: 'flex', gap: '2.5rem', justifyContent: 'center', marginBottom: '1rem' }}>
        <Figure value={score.toLocaleString()} label="スコア" />
        {type === 'victory' && <Figure value={`${time}秒`} label="クリアタイム" />}
        <Figure value={`${notesFound} / ${JOURNAL.length}`} label="見つけた手記" />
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
        <div style={{ color: '#c9a878', fontSize: '0.9375rem', marginBottom: '0.75rem' }}>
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
  </>
);

export const ResultScreen: React.FC<ResultScreenProps> = ({
  type,
  onDone,
  onRetry,
  difficultyLabel,
  notesFound = 0,
  onChapterCard,
  ...result
}) => {
  const lines = storyLines(type, notesFound);
  const [idx, setIdx] = useState(0);
  const [ready, setReady] = useState(false);
  // 脱出したときは、文の後に章の題字を挟む
  const showsCard = type === 'victory' && idx === lines.length && !ready;
  const lastStep = type === 'victory' ? lines.length : lines.length - 1;

  useEffect(() => {
    if (ready) return;
    const t = setTimeout(
      () => (idx < lastStep ? setIdx(i => i + 1) : setReady(true)),
      showsCard ? CARD_DURATION : LINE_DURATION
    );
    return () => clearTimeout(t);
  }, [idx, lastStep, ready, showsCard]);

  useEffect(() => {
    if (showsCard) onChapterCard?.();
  }, [showsCard, onChapterCard]);

  /** 導入ではゲームへ進み、終わりの物語では文だけを飛ばして結果を出す */
  const skipStory = () => {
    if (type === 'intro') {
      onDone();
      return;
    }
    setIdx(lastStep);
    setReady(true);
  };

  const showsResult = type !== 'intro' && ready;

  return (
    <>
      <Backdrop scene={type} step={idx} />
      {type === 'victory' && <Glare $level={ready ? 0 : GLARE_BY_LINE[idx] ?? 0} />}
      <StoryStage $showsResult={showsResult}>
        <StoryMain aria-live="polite">
          {showsCard && (
            <ChapterCard>
              <h2>{`${CONTENT.chapter.number}　${CONTENT.chapter.title}　了`}</h2>
              <p>── つづく</p>
            </ChapterCard>
          )}
          {!showsCard && !showsResult && <StoryLine key={idx}>{lines[idx]}</StoryLine>}
          {type !== 'intro' && ready && <ResultSummary type={type} notesFound={notesFound} {...result} />}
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
              style={{ width: 'auto', padding: '0.75rem 1.5rem', backgroundColor: 'rgba(92, 60, 24, 0.95)', borderColor: '#c9a878' }}
            >
              {`もう1回（${difficultyLabel}）`}
            </ControlBtn>
          )}
          {ready && (
            <ControlBtn onClick={onDone} style={{ width: 'auto', padding: '0.75rem 2rem' }}>
              {type === 'intro' ? 'ゲーム開始' : 'タイトルへ'}
            </ControlBtn>
          )}
        </StoryActions>
      </StoryStage>
    </>
  );
};
