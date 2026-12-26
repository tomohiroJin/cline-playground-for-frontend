import React, { useMemo } from 'react';
import { Theme, ThemeId, PuzzleRecord } from '../../domain/types';
import { MedalRecord } from '../../domain/puzzle/services/challenge-evaluator';
import { buildCollectionSummary } from '../../domain/collection/collection-service';
import ArtworkFrame from './ArtworkFrame';
import CuratorGoalBanner from './CuratorGoalBanner';
import {
  ViewContainer,
  ViewHeader,
  ViewTitle,
  BackButton,
  Room,
  RoomHeader,
  RoomName,
  RoomRate,
  Wall,
  LockedRoom,
} from './CollectionView.styles';

export interface CollectionViewProps {
  readonly themes: Theme[];
  readonly records: PuzzleRecord[];
  readonly totalClears: number;
  readonly medals?: readonly MedalRecord[];
  /** 条件が変わる前に解放していたテーマ */
  readonly keptThemeIds?: readonly ThemeId[];
  readonly onBack: () => void;
}

/** 収蔵目録の独立ビュー。展示室ごとに作品の壁を並べる */
const CollectionView: React.FC<CollectionViewProps> = ({
  themes,
  records,
  totalClears,
  medals,
  keptThemeIds,
  onBack,
}) => {
  const summary = useMemo(
    () => buildCollectionSummary(themes, records, totalClears, medals, keptThemeIds),
    [themes, records, totalClears, medals, keptThemeIds]
  );

  return (
    <ViewContainer>
      <ViewHeader>
        <ViewTitle>収蔵目録</ViewTitle>
        <BackButton onClick={onBack}>戻る</BackButton>
      </ViewHeader>

      <CuratorGoalBanner goal={summary.goal} />

      {summary.rooms.map(room => (
        <Room key={room.themeId}>
          <RoomHeader>
            <RoomName>{room.name}</RoomName>
            {room.isUnlocked && (
              <RoomRate>{room.collectedCount} / {room.totalCount}</RoomRate>
            )}
          </RoomHeader>
          {room.isUnlocked ? (
            <Wall>
              {room.artworks.map(artwork => (
                <ArtworkFrame key={artwork.imageId} artwork={artwork} />
              ))}
            </Wall>
          ) : (
            <LockedRoom>{room.unlockHint}</LockedRoom>
          )}
        </Room>
      ))}
    </ViewContainer>
  );
};

export default CollectionView;
