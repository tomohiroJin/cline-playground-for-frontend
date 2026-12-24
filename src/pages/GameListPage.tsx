import React, { useCallback, useMemo } from 'react';
import { useScrollReveal } from '../hooks/useScrollReveal';
import { useLazyImage } from '../hooks/useLazyImage';
import { useItemListSchema } from '../hooks/useItemListSchema';
import { HomeParallaxBg } from '../components/organisms/HomeParallaxBg';
import { ParticleField } from '../components/atoms/ParticleField';
import { TypeWriter } from '../components/atoms/TypeWriter';
import { CountUp } from '../components/atoms/CountUp';

import {
  PageContainer,
  ContentWrapper,
  HeroSection,
  HeroTitle,
  HeroSubtitle,
  GameCounter,
  BentoGrid,
  GameCardContainer,
  CardImageArea,
  CardImage,
  CardContent,
  CardTitle,
  GameDescription,
  PlayButton,
} from './GameListPage.styles';
import { GAMES } from '../games';
import type { GameManifest } from '../shared/game-manifest';

/** ファーストビューに表示するカードの数 */
const EAGER_CARD_COUNT = 3;

/** 個別ゲームカードコンポーネント */
const GameCard: React.FC<{ game: GameManifest; index: number }> = ({ game, index }) => {
  const isEager = index < EAGER_CARD_COUNT;

  // 先頭以外は表示域に近づいてから src を入れる（画像の取得を遅らせる）
  const loadImage = useCallback(
    () => Promise.resolve({ default: game.cardImage }),
    [game.cardImage]
  );
  const { ref, src: lazySrc } = useLazyImage(loadImage, isEager);

  // 先頭のカードは初回描画から表示する
  const imageSrc = isEager ? game.cardImage : lazySrc;

  return (
    <GameCardContainer
      to={game.path}
      aria-label={`${game.title} ゲームをプレイする`}
    >
      <CardImageArea ref={ref}>
        {imageSrc && (
          <CardImage
            src={imageSrc}
            alt={`${game.title}のゲーム画面プレビュー`}
            fetchPriority={index === 0 ? 'high' : undefined}
            loading={isEager ? 'eager' : 'lazy'}
          />
        )}
      </CardImageArea>
      <CardContent>
        <CardTitle>{game.title}</CardTitle>
        <GameDescription>{game.cardDescription}</GameDescription>
        <PlayButton aria-hidden="true">
          Play Now <span>→</span>
        </PlayButton>
      </CardContent>
    </GameCardContainer>
  );
};

const GameListPage: React.FC = () => {
  // ホームページ用 ItemList 構造化データを挿入
  useItemListSchema();
  const gridRef = useScrollReveal<HTMLElement>();

  const cards = useMemo(
    () =>
      GAMES.map((game, index) => (
        <GameCard key={game.id} game={game} index={index} />
      )),
    []
  );

  return (
    <PageContainer>
      <HomeParallaxBg />
      <ParticleField count={25} speed={1} />
      <ContentWrapper>
        <HeroSection>
          <HeroTitle>Game Platform</HeroTitle>
          <HeroSubtitle>
            <TypeWriter
              text="厳選されたインタラクティブなゲーム体験を、ここから始めよう。"
              speed={50}
            />
          </HeroSubtitle>
          <GameCounter>
            <CountUp end={GAMES.length} duration={1500} suffix=" Games" />
          </GameCounter>
        </HeroSection>

        <BentoGrid ref={gridRef} aria-label="提供中のゲーム一覧">
          {cards}
        </BentoGrid>
      </ContentWrapper>
    </PageContainer>
  );
};

export default GameListPage;
