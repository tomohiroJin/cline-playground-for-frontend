/**
 * 復習選択画面
 *
 * 誤答 / ブックマーク / ジャンル から復習を開始する入口。
 * 他の画面（AchievementScreen, StudySelectScreen 等）と同じ PageWrapper + Scanlines + Panel の
 * 標準クロームで包み、ページレベルで表示したときの視覚的統一感を保つ。
 */
import React from 'react';
import { ReviewSource } from '../../../domain/quiz';
import { TAG_MASTER } from '../../../domain/quiz/questions/tag-master';
import { COLORS } from '../../../domain/constants';
import { FONTS } from '../../styles/fonts';
import {
  PageWrapper,
  Panel,
  Scanlines,
  Button,
  SectionBox,
} from '../../styles';

interface ReviewSelectScreenProps {
  wrongCount: number;
  bookmarkCount: number;
  /** 復習元を選ぶ（ジャンルのときは tagId も渡す） */
  onSelectSource: (source: ReviewSource, tagId?: string) => void;
  onBack: () => void;
}

/** 復習ソースを選ぶ画面 */
export const ReviewSelectScreen: React.FC<ReviewSelectScreenProps> = ({
  wrongCount,
  bookmarkCount,
  onSelectSource,
  onBack,
}) => (
  <PageWrapper>
    <Scanlines />
    <Panel $fadeIn={false}>
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <div style={{
          fontSize: 10,
          color: COLORS.accent,
          letterSpacing: 3,
          fontFamily: FONTS.mono,
          fontWeight: 700,
        }}>
          REVIEW MODE
        </div>
        <div style={{ fontSize: 22, fontWeight: 800, color: COLORS.text2, marginTop: 6 }}>
          復習モード
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <Button
          $color={COLORS.red}
          $disabled={wrongCount === 0}
          disabled={wrongCount === 0}
          onClick={() => onSelectSource('wrong')}
        >
          誤答から復習（{wrongCount}）
        </Button>
        <Button
          $color={COLORS.yellow}
          $disabled={bookmarkCount === 0}
          disabled={bookmarkCount === 0}
          onClick={() => onSelectSource('bookmark')}
        >
          ブックマークから復習（{bookmarkCount}）
        </Button>
        <SectionBox>
          <div style={{ fontSize: 12, color: COLORS.text, marginBottom: 10, textAlign: 'center', lineHeight: 1.8 }}>
            ジャンルから復習（1回10問まで）
            <br />
            正解した問題は、誤答リストからも外れます
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
            {TAG_MASTER.map((tag) => (
              <button
                key={tag.id}
                onClick={() => onSelectSource('tag', tag.id)}
                style={{
                  background: `${tag.color}22`,
                  border: `1px solid ${tag.color}`,
                  color: tag.color,
                  padding: '8px 10px',
                  minHeight: 36,
                  borderRadius: 6,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                {tag.name}
              </button>
            ))}
          </div>
        </SectionBox>
        <Button $color={COLORS.muted} onClick={onBack}>
          タイトルへ戻る
        </Button>
      </div>
    </Panel>
  </PageWrapper>
);
