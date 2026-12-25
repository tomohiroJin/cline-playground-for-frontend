/**
 * 1つの盤面で遊ぶ画面。盤面は親（ページ）がシードから作って渡す。
 */
import React from 'react';
import styled from 'styled-components';
import { upsertPlayLog } from '../../application/play-log';
import type { PlayLogRepository } from '../../application/play-log';
import { toPlayLog } from '../../application/session';
import type { HourBoard } from '../../domain/hour-board';
import { countChoices } from '../../domain/choices';
import type { GameState } from '../../domain/turn';
import { COLORS } from '../colors';
import { useAkatsukiGame } from '../hooks/use-akatsuki-game';
import { useYokaiFocus } from '../hooks/use-yokai-focus';
import { MINCHO, YOKAI_FUDA } from '../yokai-fuda';
import { Board } from './Board';
import { DevLogPanel } from './DevLogPanel';

// 並べ方は親（ページ）に任せる。E2E 用の data-status を付けるための入れ物
const Game = styled.div`
  display: contents;
`;

const Status = styled.p`
  margin: 0;
  min-height: 1.5em;
  font-size: 1.125rem;
`;

const BestScore = styled.p`
  margin: 0;
  font-size: 1rem;
`;

const Tally = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: min(100%, 392px);
  min-height: 40px;
`;

const MemorizedArea = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const MemorizedList = styled.ul`
  display: flex;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const MemorizedFuda = styled.li`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 6px;
  font-family: ${MINCHO};
  font-size: 20px;
  line-height: 1;
`;

const Charms = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: min(100%, 392px);
  font-size: 0.9375rem;
`;

// 構えているあいだは、枠を二重にして地を反転する（色だけにしない）
const SongButton = styled.button<{ $armed: boolean }>`
  min-height: 44px;
  padding: 6px 12px;
  border: ${({ $armed }) => ($armed ? `4px double ${COLORS.shikkoku}` : `2px solid ${COLORS.kinari}`)};
  border-radius: 8px;
  background: ${({ $armed }) => ($armed ? COLORS.kinari : COLORS.kuro)};
  color: ${({ $armed }) => ($armed ? COLORS.shikkoku : COLORS.kinari)};
  font-size: 0.9375rem;
  cursor: pointer;

  &:disabled {
    border-style: dashed;
    cursor: default;
    opacity: 0.6;
  }
`;

const Notice = styled.p`
  margin: 0;
  min-height: 1.5em;
  font-size: 0.9375rem;
`;

const Buttons = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
`;

const ActionButton = styled.button`
  min-width: 104px;
  min-height: 48px;
  padding: 8px 12px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 8px;
  background: ${COLORS.kuro};
  color: ${COLORS.kinari};
  font-size: 1rem;
  cursor: pointer;

  &:disabled {
    border-style: dashed;
    cursor: default;
    opacity: 0.6;
  }
`;

const Legend = styled.p`
  max-width: 392px;
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.6;
`;

const SeedLabel = styled.p`
  margin: 0;
  font-size: 0.8125rem;
`;

const describeStatus = (state: GameState, turnLimit: number): string => {
  switch (state.status) {
    case 'playing':
      return `残り ${turnLimit - state.step} 手`;
    case 'survived':
      return `${turnLimit}手、生き延びた。`;
    case 'caught':
      return '見つかった。';
  }
};

const toPercent = (score: number, bestScore: number): number => (bestScore > 0 ? Math.round((score / bestScore) * 100) : 0);

type AkatsukiGameProps = {
  readonly board: HourBoard;
  /** 今夜の最善点（御札なしで生き延びたときの最高得点） */
  readonly bestScore: number;
  /** 盤面の番号（シード） */
  readonly seed: number;
  readonly repository: PlayLogRepository;
  readonly showDevLog: boolean;
  readonly onNextBoard?: () => void;
};

export const AkatsukiGame: React.FC<AkatsukiGameProps> = ({ board, bestScore, seed, repository, showDevLog, onNextBoard }) => {
  const { session, isSongArmed, act, toggleSong, restart } = useAkatsukiGame(board, seed, repository);
  const focus = useYokaiFocus();
  const { game } = session;
  const isPlaying = game.status === 'playing';

  return (
    <Game data-status={game.status}>
      <Status role="status">{describeStatus(game, board.turnLimit)}</Status>
      {!isPlaying && (
        <BestScore data-testid="best-score">
          今夜の最善点 {bestScore} 点。あなたは {game.score} 点（{toPercent(game.score, bestScore)}%）
        </BestScore>
      )}
      <Tally>
        <span>
          得点 <strong data-testid="score">{game.score}</strong>
        </span>
        <MemorizedArea>
          <span aria-hidden="true">見覚え</span>
          {game.memorized.length === 0 && <span aria-hidden="true">―</span>}
          <MemorizedList aria-label="見覚えた妖怪">
            {game.memorized.map((yokai) => (
              <MemorizedFuda key={yokai} data-memorized={yokai}>
                {YOKAI_FUDA[yokai]}
              </MemorizedFuda>
            ))}
          </MemorizedList>
        </MemorizedArea>
      </Tally>
      <Charms>
        <span>
          襟の守り ×<span data-testid="collar">{game.charms.collar}</span>
        </span>
        <SongButton
          type="button"
          aria-pressed={isSongArmed}
          $armed={isSongArmed}
          disabled={!isPlaying || game.charms.song === 0}
          onClick={toggleSong}
        >
          酔ったふりの歌 ×<span data-testid="song">{game.charms.song}</span>
        </SongButton>
      </Charms>
      <Notice role="note">
        {game.guarded && <span data-testid="guarded">襟の守りが身代わりになった。</span>}
        {isSongArmed && <span data-testid="song-chant">カタシハヤ ― 次の手は、どの危険も効かない。</span>}
      </Notice>
      <Board board={board} state={game} focus={focus} onMove={(direction) => act({ kind: 'move', direction })} />
      <Buttons>
        <ActionButton type="button" disabled={!isPlaying} onClick={() => act({ kind: 'wait' })}>
          どっこいしょ
        </ActionButton>
        <ActionButton type="button" onClick={restart}>
          もう一度
        </ActionButton>
        <ActionButton type="button" onClick={onNextBoard}>
          別の盤面
        </ActionButton>
      </Buttons>
      <SeedLabel>
        盤面の番号 <span data-testid="seed">{seed}</span>
      </SeedLabel>
      <Legend>
        朱の斜線と「×」は、次の手で危険になるマス。妖怪の上下左右の隣で手を終えると、形を見覚える。見覚えた妖怪は「!」が付き、次の手だけ上下左右の隣も危険になる。札にマウスを乗せるか長押しすると、その妖怪のぶんを破線で囲む。襟の守りは、見つかったとき1度だけ身代わりになる。酔ったふりの歌は、新しい妖怪を3体見覚えるごとに1回分もらえ、押してから打った手は危険が効かない。
      </Legend>
      {showDevLog && (
        <DevLogPanel
          logs={upsertPlayLog(repository.load(), toPlayLog(session)).filter((log) => log.turns.length > 0)}
          current={countChoices(board, game)}
        />
      )}
    </Game>
  );
};
