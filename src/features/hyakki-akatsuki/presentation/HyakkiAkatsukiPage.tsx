/**
 * 百鬼うつし・暁 ― 辻をやり過ごす
 * 亥の刻の盤面で、行列4体（鬼・傘・目・狐）をやり過ごしながら形を見覚えて、12手生き延びる。
 */
import React from 'react';
import styled from 'styled-components';
import { upsertPlayLog } from '../application/play-log';
import { toPlayLog } from '../application/session';
import { BOAR_HOUR } from '../domain/boar-hour';
import { countChoices } from '../domain/choices';
import type { GameState } from '../domain/turn';
import { playLogStorage } from '../infrastructure/play-log-storage';
import { manifest } from '../manifest';
import { COLORS } from './colors';
import { Board } from './components/Board';
import { DevLogPanel } from './components/DevLogPanel';
import { useAkatsukiGame } from './hooks/use-akatsuki-game';
import { useYokaiFocus } from './hooks/use-yokai-focus';
import { MINCHO, YOKAI_FUDA } from './yokai-fuda';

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

const Status = styled.p`
  margin: 0;
  min-height: 1.5em;
  font-size: 1.125rem;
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

const Buttons = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
`;

const ActionButton = styled.button`
  min-width: 132px;
  min-height: 48px;
  padding: 8px 20px;
  border: 2px solid ${COLORS.kinari};
  border-radius: 8px;
  background: ${COLORS.kuro};
  color: ${COLORS.kinari};
  font-size: 1.125rem;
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

const isDevMode = (): boolean => new URLSearchParams(window.location.search).get('dev') === '1';

const HyakkiAkatsukiPage: React.FC = () => {
  const { session, act, restart } = useAkatsukiGame(BOAR_HOUR, playLogStorage);
  const focus = useYokaiFocus();
  const { game } = session;

  return (
    <Screen data-status={game.status}>
      <Title>{manifest.title}</Title>
      <Status role="status">{describeStatus(game, BOAR_HOUR.turnLimit)}</Status>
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
      <Board board={BOAR_HOUR} state={game} focus={focus} onMove={(direction) => act({ kind: 'move', direction })} />
      <Buttons>
        <ActionButton type="button" disabled={game.status !== 'playing'} onClick={() => act({ kind: 'wait' })}>
          どっこいしょ
        </ActionButton>
        <ActionButton type="button" onClick={restart}>
          もう一度
        </ActionButton>
      </Buttons>
      <Legend>
        朱の斜線と「×」は、次の手で危険になるマス。妖怪の上下左右の隣で手を終えると、形を見覚える。見覚えた妖怪は「!」が付き、次の手だけ上下左右の隣も危険になる。札にマウスを乗せるか長押しすると、その妖怪のぶんを破線で囲む。
      </Legend>
      {isDevMode() && (
        <DevLogPanel
          logs={upsertPlayLog(playLogStorage.load(), toPlayLog(session)).filter((log) => log.turns.length > 0)}
          current={countChoices(BOAR_HOUR, game)}
        />
      )}
    </Screen>
  );
};

export default HyakkiAkatsukiPage;
