/**
 * 灰燼の城壁 - 1ステージの戦闘画面（反復7 段階1・設計書 §3.2）
 *
 * 反復6 までの RunView（単発ラン）を遠征の1ステージに縮めたもの。
 * 集計と再挑戦は遠征の結果画面（ExpeditionSummary）へ移した。
 * ステージごとに出すと、遠征の途中で集計が答えを教えてしまう。
 *
 * **ステージが変わるたびに key を変えて再マウントすること**（ExpeditionView）。
 * フックの ref（選択中カード・通知・集計）がステージをまたいで残らないようにする。
 */
import React, { useCallback, useEffect, useState } from 'react';
import styled from 'styled-components';
import type { StageMap } from '../domain/board/stage-map';
import { leakedEnemiesOf } from '../domain/combat/leaked-enemies';
import { getCardDefinition } from '../domain/cards/card-pool';
import { placementKindOf } from '../domain/cards/card-definition';
import type { CombatState } from '../domain/combat/combat-state';
import type { StageResult } from '../domain/expedition/expedition-state';
import { useAshenRampartGame } from './use-ashen-rampart-game';
import { WavePreviewLine, LifeLossReasonLine, DANGER_LIFE } from './RunStatusBar';
import { BattleTopBand } from './BattleTopBand';
import { LowScreenHint } from './LowScreenHint';
import { BoardGrid } from './BoardGrid';
import { HandArea } from './HandArea';
import { BoardInfoSlot, FIRST_GUIDE_TEXT, PREPARE_GUIDE_TEXT } from './BoardInfoSlot';
import { PrepareLabels } from './PrepareLabels';
import { StartOverlay } from './StartOverlay';
import { StageEnemyList } from './StageEnemyList';
import { MoreBelowScroll } from './MoreBelowScroll';
import { LevyChoice } from './LevyChoice';
import { BattleAnnouncer } from './BattleAnnouncer';
import { CountdownDisplay } from './CountdownDisplay';
import { COLORS } from './theme';
import {
  BOARD_COLUMNS,
  BOARD_MAX_PX,
  BOARD_PADDING_PX,
  BOARD_ROWS,
  HAND_BAND_PX,
  HEADER_CLEARANCE,
  INFO_COLUMN_WIDTH,
  MEDIA_LOW,
  MEDIA_SIDE_BY_SIDE,
  MEDIA_STACKED_NARROW_HAND,
  STACKED_HAND_LAYOUT,
  TOP_BAND_PX,
  TOP_BAND_STACKED_PX,
  handBandPx,
} from './layout-constants';

/**
 * 戦闘画面（反復7 画面の寸法・設計書 §3.2・§3.4）
 *
 * 横並び: 100dvh のグリッド。上の帯と手札の帯は高さ固定、中央の行は minmax(0, 1fr)
 * （1fr のままだと最小値が auto になり、情報の列の中身に押し広げられて手札の帯が
 * 画面の外へ出る。第3版の検証者の模型で実測）。中央は「盤面の側｜情報の列（固定幅）」。
 * 縦1列: 文書のスクロールを許し、手札の帯を下端に固定（sticky）。盤面は表示領域の高さで頭打ち。
 * 低い画面: 縦1列だが手札の帯を固定しない。
 */
const Screen = styled.div`
  --top-band-h: ${TOP_BAND_STACKED_PX}px;
  --hand-band-h: ${handBandPx(STACKED_HAND_LAYOUT.wide.rows)}px;
  display: flex;
  flex-direction: column;
  background: ${COLORS.dominant};
  color: ${COLORS.secondary};

  @media ${MEDIA_STACKED_NARROW_HAND} {
    --hand-band-h: ${handBandPx(STACKED_HAND_LAYOUT.narrow.rows)}px;
  }

  @media ${MEDIA_SIDE_BY_SIDE} {
    --top-band-h: ${TOP_BAND_PX}px;
    --hand-band-h: ${HAND_BAND_PX}px;
    display: grid;
    height: 100dvh;
    grid-template-rows: var(--top-band-h) minmax(0, 1fr) var(--hand-band-h);
    grid-template-columns: minmax(0, 1fr) ${INFO_COLUMN_WIDTH};
    grid-template-areas:
      'top top'
      'board info'
      'hand hand';
  }
`;

const TopArea = styled.div`
  grid-area: top;
`;

/** 盤面の側。横並びでは幅も高さもグリッドで決まるので、ここにだけ container-type: size を付ける */
const BoardSide = styled.div`
  grid-area: board;
  position: relative;
  padding: ${BOARD_PADDING_PX}px;

  @media ${MEDIA_SIDE_BY_SIDE} {
    min-height: 0;
    container-type: size;
  }
`;

const BoardWrapper = styled.div`
  position: relative;
  margin: 0 auto;
  /* 縦1列: 幅いっぱい。ただし表示領域の高さから上の帯・手札の帯・余白を引いた高さで頭打ち */
  width: min(
    100%,
    calc((100dvh - var(--top-band-h) - var(--hand-band-h) - ${BOARD_PADDING_PX * 2}px) * ${BOARD_COLUMNS} / ${BOARD_ROWS}),
    ${BOARD_MAX_PX}px
  );

  @media ${MEDIA_LOW} {
    width: min(100%, ${BOARD_MAX_PX}px);
  }

  @media ${MEDIA_SIDE_BY_SIDE} {
    width: min(100cqw, calc(100cqh * ${BOARD_COLUMNS} / ${BOARD_ROWS}), ${BOARD_MAX_PX}px);
  }
`;

/** 決着は盤面の枠の上に重ねる（いままでは凡例の下にあり、1280×720 では画面の外になる） */
const SettleOverlay = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(26, 22, 20, 0.72);
  z-index: 5;
`;

const InfoColumn = styled.div`
  grid-area: info;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 12px;
  box-sizing: border-box;

  /* 縦1列: 拒否理由／能力表示 → 理由 → 予告 → 敵（設計書 §3.4。拒否理由は盤面のすぐ下） */
  & > [data-testid='board-info-slot'] {
    order: 1;
  }
  & > [data-testid='life-loss-reason-slot'] {
    order: 2;
  }
  & > [data-testid='info-preview'] {
    order: 3;
  }
  & > [data-testid='info-enemies'] {
    order: 4;
  }
  & > [data-testid='info-more-below'] {
    order: 5;
  }

  @media ${MEDIA_SIDE_BY_SIDE} {
    min-height: 0;
    & > * {
      order: 0 !important;
    }
  }
`;

const HandAreaSlot = styled.div`
  grid-area: hand;
  position: sticky;
  bottom: 0;
  z-index: 4;

  @media ${MEDIA_LOW} {
    position: static;
  }
`;

const Result = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;
  padding: 16px;
`;

const ActionButton = styled.button`
  min-height: 44px;
  padding: 0 16px;
  background: transparent;
  color: ${COLORS.secondary};
  border: 1px solid ${COLORS.secondary};
  border-radius: 4px;
  cursor: pointer;
  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
`;

/** やめる確認の2つのボタン。狭い幅では折り返す */
const QuitActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
`;

/** 決着ボタンの文言。勝って次のステージがあるときだけ獲得へ進む */
export const SETTLE_TO_OFFER_LABEL = '獲得へ進む';
export const SETTLE_TO_SUMMARY_LABEL = '遠征の結果へ';

/** いま選んだまま始めて、盤面に置ける札か */
const isPlaceableNow = (cardId: string, mana: number): boolean => {
  const card = getCardDefinition(cardId);
  return placementKindOf(card) !== 'none' && card.cost <= mana;
};

export interface StageViewProps {
  cards: readonly string[];
  seed: number;
  map: StageMap;
  initialState: CombatState;
  expeditionId: string;
  stageIndex: number;
  /** 最終ステージか。決着ボタンの文言を決める */
  isFinalStage: boolean;
  /** 盤面の上に出す遠征の帯（ExpeditionBar） */
  banner?: React.ReactNode;
  onSettled: (result: StageResult) => void;
  /** 遠征を途中でやめる（Issue #219 候補3）。渡したときだけ、一時停止中に「やめる」を出す */
  onQuit?: () => void;
  /** 初めて遊ぶ人か。始める前の案内に、目的と置き方の要点を出す（Issue #460） */
  isFirstVisit?: boolean;
  /** 「開始」を押したときに呼ぶ */
  onBegin?: () => void;
}

export const StageView: React.FC<StageViewProps> = ({
  cards,
  seed,
  map,
  initialState,
  expeditionId,
  stageIndex,
  isFinalStage,
  banner,
  onSettled,
  onQuit,
  isFirstVisit = false,
  onBegin,
}) => {
  // 各層の前に、地図と初手を見る時間を置く。「開始」を押すまで時間は進まない（Issue #460）
  const [isPreparing, setIsPreparing] = useState(initialState.outcome === 'playing');
  const [isBriefingShown, setIsBriefingShown] = useState(false);
  const game = useAshenRampartGame({
    cards,
    seed,
    map,
    initialState,
    expeditionId,
    stageIndex,
    isWaitingToStart: isPreparing,
  });
  const selectedCardId = game.selectedIndex === null ? undefined : game.state.deck.hand[game.selectedIndex];
  // 決着ボタンは押すと無効にする（PR #211 Fix B）。二重クリックで settleStage が
  // 再描画前に2回呼ばれると advanceStage が非'stage'フェーズに対して走るため、
  // OfferChoice と同じ考え方でUI側からも二重送信の経路を断つ
  const [isSettled, setIsSettled] = useState(false);
  // 「やめる」は確認を1段はさむ（押し間違いで遠征を失わせない）。確認は一時停止中にだけ開く
  const [isQuitConfirming, setIsQuitConfirming] = useState(false);
  const [isQuitting, setIsQuitting] = useState(false);
  const { togglePause, selectCard, selectedIndex, state } = game;
  const begin = useCallback(() => {
    // 説明を読むために選んだだけの札（その場で効く札・マナの足りない札）は選択を外してから始める
    if (selectedIndex !== null && selectedCardId !== undefined && !isPlaceableNow(selectedCardId, state.mana)) {
      selectCard(selectedIndex);
    }
    setIsPreparing(false);
    onBegin?.();
  }, [selectCard, selectedIndex, selectedCardId, state.mana, onBegin]);
  // 一時停止を切り替えたら確認は閉じる（開いたまま再開し、次に止めたとき勝手に開かないように）
  const handleTogglePause = useCallback(() => {
    setIsQuitConfirming(false);
    togglePause();
  }, [togglePause]);

  // デッキ構成を下までスクロールしてから始めると、縦1列では戦闘が途中から見える（設計書 §4.3）。
  // ステージごとに key で作り直されるので、層が変わるたびにも先頭へ戻す
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // スペースキーで一時停止（設計書 §9.6）。始める前は「開始」、説明・確認を開いている間は何もしない
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // 入力要素にフォーカスがある間はスペースを奪わない
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable)
      ) {
        return;
      }
      if (event.code !== 'Space') return;
      event.preventDefault();
      if (!isPreparing) handleTogglePause();
      else if (!isBriefingShown && !isQuitConfirming) begin();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePause, begin, isPreparing, isBriefingShown, isQuitConfirming]);

  const isLevyBlocked = game.isPaused || game.state.outcome !== 'playing';

  return (
    <>
      {isBriefingShown && <StartOverlay onClose={() => setIsBriefingShown(false)} />}
      <Screen data-testid="ashen-rampart-layout" data-header-clearance={HEADER_CLEARANCE} inert={isBriefingShown}>
        <TopArea>
          <BattleTopBand
            banner={banner}
            life={game.state.life}
            isDanger={game.state.life <= DANGER_LIFE}
            isLeaking={game.effects.some((e) => e.kind === 'leak')}
            isPaused={game.isPaused}
            onTogglePause={handleTogglePause}
            // 決着した後は決着ボタンで進むので、やめる入口は出さない
            onQuit={onQuit && game.state.outcome === 'playing' ? () => setIsQuitConfirming(true) : undefined}
            onShowBriefing={isPreparing ? () => setIsBriefingShown(true) : undefined}
          />
        </TopArea>
        <BoardSide data-testid="board-side">
          <LowScreenHint />
          {/* 徴発は構築・獲得の両プールから外れており（availability: 'retired'）遠征では描画されない。
              盤面の上に残すが高さは変わらない（反復7 段階2 §4.0 a。§3.5 により徴発の UI は触らない） */}
          <LevyChoice options={game.levyOptions} onChoose={game.chooseLevy} disabled={isLevyBlocked} />
          <BattleAnnouncer message={game.announcement} />
          <BoardWrapper data-testid="board-wrapper">
            <BoardGrid
              map={game.map}
              state={game.state}
              placeableCells={game.visiblePlaceableCells}
              blockedCells={game.blockedCells}
              effects={game.effects}
              onCellClick={game.interactCell}
              inspectedPlate={game.inspectedPlate}
              reachHintCells={game.threatenedCells}
              placingCardId={game.placingCardId}
            />
            {isPreparing ? (
              <PrepareLabels map={game.map} waves={game.state.waves} />
            ) : (
              <CountdownDisplay tick={game.state.tick} />
            )}
            {game.state.outcome !== 'playing' && (
              <SettleOverlay>
                <Result>
                  <p>{game.state.outcome === 'won' ? '砦は守られた' : '城壁は灰燼に帰した'}</p>
                  <ActionButton
                    type="button"
                    disabled={isSettled}
                    onClick={() => {
                      setIsSettled(true);
                      onSettled({
                        won: game.state.outcome === 'won',
                        lifeLeft: game.state.life,
                        enemiesDefeated: game.enemiesDefeated,
                        leaks: leakedEnemiesOf(game.state),
                      });
                    }}
                  >
                    {game.state.outcome === 'won' && !isFinalStage ? SETTLE_TO_OFFER_LABEL : SETTLE_TO_SUMMARY_LABEL}
                  </ActionButton>
                </Result>
              </SettleOverlay>
            )}
            {onQuit && isQuitConfirming && (game.isPaused || isPreparing) && game.state.outcome === 'playing' && (
              <SettleOverlay role="alertdialog" aria-label="遠征をやめる確認">
                <Result>
                  <p>この遠征をやめますか？ ここまでの進みは残りません</p>
                  <QuitActions>
                    <ActionButton
                      type="button"
                      disabled={isQuitting}
                      onClick={() => {
                        setIsQuitting(true);
                        onQuit();
                      }}
                    >
                      遠征をやめる
                    </ActionButton>
                    <ActionButton type="button" disabled={isQuitting} onClick={() => setIsQuitConfirming(false)}>
                      続ける
                    </ActionButton>
                  </QuitActions>
                </Result>
              </SettleOverlay>
            )}
          </BoardWrapper>
        </BoardSide>
        <InfoColumn data-testid="info-column">
          <WavePreviewLine state={game.state} laneNames={game.map.laneNames} />
          {/* 敵の欄だけ列の中でスクロールし、隠れた中身があれば「続きがあります」を出す（設計書 §3.2） */}
          <MoreBelowScroll scrollTestId="info-enemies" hintTestId="info-more-below">
            <StageEnemyList waves={game.state.waves} />
          </MoreBelowScroll>
          <LifeLossReasonLine reason={game.lifeLossReason} />
          <BoardInfoSlot
            rejectionNotice={game.rejectionNotice}
            inspectedPlate={game.inspectedPlate}
            // いま札を選んでいる間は再点火チップを出さない（反復7 段階2・§4.3 #4）
            isDuringCardSelection={game.selectedIndex !== null}
            inspectedEnemyId={game.inspectedEnemyId}
            inspectedPlateInReach={game.inspectedPlateInReach}
            selectedCardId={selectedCardId}
            prepareGuide={isPreparing ? (isFirstVisit ? FIRST_GUIDE_TEXT : PREPARE_GUIDE_TEXT) : undefined}
          />
        </InfoColumn>
        <HandAreaSlot>
          <HandArea
            state={game.state}
            selectedIndex={game.selectedIndex}
            onSelect={game.selectCard}
            onDiscard={game.discardCard}
            overflowNotice={game.overflowNotice}
            onStart={isPreparing ? begin : undefined}
          />
        </HandAreaSlot>
      </Screen>
    </>
  );
};
