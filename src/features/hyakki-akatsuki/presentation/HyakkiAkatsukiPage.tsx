/**
 * 百鬼うつし・暁 ― 辻をやり過ごす
 * 四刻（亥・子・丑・寅）の盤面をシードから作り、行列と辻の妖怪をやり過ごしながら形を見覚えて、夜明けまで生き延びる。
 * 盤面の番号（シード）は URL の ?seed= で指定できる。指定がなければ、開いた時刻から決める。
 * 開いたときに、導入を1画面だけ出す（ボタンひとつで飛ばせる）。
 */
import React, { useMemo, useState } from 'react';
import styled from 'styled-components';
import { adoptNight } from '../domain/evaluate';
import { solveNight } from '../domain/solver';
import { INTRO } from '../domain/story';
import { playLogStorage } from '../infrastructure/play-log-storage';
import { recordStorage } from '../infrastructure/record-storage';
import { manifest } from '../manifest';
import { COLORS } from './colors';
import { AkatsukiGame } from './components/AkatsukiGame';
import { MINCHO } from './yokai-fuda';

const Screen = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  min-height: 100vh;
  /* 上の余白は、サイト共通の「戻る」ボタンと題名が重ならないための分 */
  padding: 64px 16px 24px;
  box-sizing: border-box;
  background: ${COLORS.shikkoku};
  color: ${COLORS.kinari};
  text-align: center;
`;

const Title = styled.h1`
  margin: 0;
  font-size: 1.25rem;
`;

const RetryButton = styled.button`
  min-height: 48px;
  padding: 8px 16px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 8px;
  background: ${COLORS.kuro};
  color: ${COLORS.kinari};
  font-size: 1rem;
  cursor: pointer;
`;

const Intro = styled.p`
  width: min(92vw, 420px);
  margin: 16px 0 8px;
  font-family: ${MINCHO};
  font-size: 1.0625rem;
  line-height: 2;
  text-align: left;
`;

const MAX_SEED = 0xffffffff;
/** 時刻から決める番号は、読み上げやすいように6桁までにする */
const CLOCK_SEED_RANGE = 1_000_000;

const parseSeed = (raw: string | null): number | undefined => {
  const seed = raw === null || raw.trim() === '' ? NaN : Number(raw);
  return Number.isInteger(seed) && seed >= 0 && seed <= MAX_SEED ? seed : undefined;
};

const readSearchParam = (name: string): string | null => new URLSearchParams(window.location.search).get(name);

const chooseInitialSeed = (): number => parseSeed(readSearchParam('seed')) ?? Date.now() % CLOCK_SEED_RANGE;

const nextSeedOf = (seed: number): number => (seed >= MAX_SEED ? 0 : seed + 1);

const HyakkiAkatsukiPage: React.FC = () => {
  const [seed, setSeed] = useState(chooseInitialSeed);
  const boards = useMemo(() => adoptNight(seed)?.map(({ board }) => board), [seed]);
  // 今夜の最善点は数えるのに時間がかかるので、夜が終わってから1度だけ数える
  const countBestScore = useMemo(() => {
    const cache: { score?: number } = {};
    return (): number => {
      cache.score ??= boards ? (solveNight(boards)?.score ?? 0) : 0;
      return cache.score;
    };
  }, [boards]);
  const goToNextBoard = (): void => setSeed(nextSeedOf);
  const [isIntroOpen, setIsIntroOpen] = useState(true);

  return (
    <Screen>
      <Title>{manifest.title}</Title>
      {isIntroOpen ? (
        <>
          <Intro data-testid="intro">{INTRO}</Intro>
          <RetryButton type="button" autoFocus onClick={() => setIsIntroOpen(false)}>
            辻へ出る
          </RetryButton>
        </>
      ) : boards ? (
        <AkatsukiGame
          // 盤面が替わったら、状態を最初から作り直す
          key={seed}
          boards={boards}
          bestScore={countBestScore}
          seed={seed}
          repository={playLogStorage}
          records={recordStorage}
          showDevLog={readSearchParam('dev') === '1'}
          onNextBoard={goToNextBoard}
        />
      ) : (
        <>
          <p role="status">盤面の番号 {seed} では、盤面を作れなかった。</p>
          <RetryButton type="button" onClick={goToNextBoard}>
            別の盤面
          </RetryButton>
        </>
      )}
    </Screen>
  );
};

export default HyakkiAkatsukiPage;
