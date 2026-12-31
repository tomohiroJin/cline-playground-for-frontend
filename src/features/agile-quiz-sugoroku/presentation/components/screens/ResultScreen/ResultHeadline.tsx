/**
 * 結果画面の見出し
 *
 * スクロールせずに読めるよう、診断名・次の目標・次にすることを1か所にまとめる。
 */
import React, { useState } from 'react';
import type { TeamType } from '../../../../domain/types';
import { COLORS } from '../../../../domain/constants';
import { AQS_IMAGES } from '../../../images';
import {
  Button,
  HotkeyHint,
  TypeCard,
  TypeEmoji,
  TypeLabel,
  TypeName,
} from '../../../styles';

interface ResultHeadlineProps {
  teamType: TeamType;
  /** 次に遊ぶときの目標 */
  nextGoal: string;
  /** 今回間違えた問題の数 */
  mistakeCount: number;
  onRetry: () => void;
  onReviewMistakes: () => void;
  onBackToTitle: () => void;
}

export const ResultHeadline: React.FC<ResultHeadlineProps> = ({
  teamType, nextGoal, mistakeCount, onRetry, onReviewMistakes, onBackToTitle,
}) => {
  const [imgError, setImgError] = useState(false);
  const imgSrc = AQS_IMAGES.types[teamType.id as keyof typeof AQS_IMAGES.types];

  return (
    <TypeCard $color={teamType.color} style={{ marginTop: 0 }}>
      {!imgError && imgSrc ? (
        <img
          src={imgSrc}
          alt=""
          onError={() => setImgError(true)}
          style={{
            width: 72, height: 72, borderRadius: '50%', objectFit: 'cover',
            border: `3px solid ${teamType.color}`, marginBottom: 6,
          }}
        />
      ) : (
        <TypeEmoji>{teamType.emoji}</TypeEmoji>
      )}
      <TypeLabel>TEAM MATURITY</TypeLabel>
      <TypeName $color={teamType.color}>{teamType.name}</TypeName>

      <div style={{
        padding: '10px 12px', marginBottom: 14, borderRadius: 8,
        background: `${COLORS.accent}12`, border: `1px solid ${COLORS.accent}40`,
      }}>
        <div style={{ fontSize: 11, color: COLORS.accent, fontWeight: 700, marginBottom: 2 }}>🎯 次の目標</div>
        <div style={{ fontSize: 14, color: COLORS.text2, fontWeight: 700, lineHeight: 1.6 }}>{nextGoal}</div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
        <Button $color={COLORS.green} onClick={onRetry} style={{ padding: '12px 24px' }}>
          ▶ 同じ設定でもう一度
          <HotkeyHint>[Enter]</HotkeyHint>
        </Button>
        {mistakeCount > 0 && (
          <Button onClick={onReviewMistakes} style={{ padding: '12px 16px', fontSize: 12 }}>
            間違えた{mistakeCount}問だけ復習
          </Button>
        )}
        <Button $color={COLORS.muted} onClick={onBackToTitle} style={{ padding: '12px 16px', fontSize: 12 }}>
          タイトルに戻る
        </Button>
      </div>
    </TypeCard>
  );
};
