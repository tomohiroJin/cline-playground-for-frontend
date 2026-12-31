/**
 * 見立て。控えに当てはまる3体の札から、盤に出てきた形を見て1枚選ぶ。押すとその場で決まる。
 * 少し塗るまでは選べないが、何を見分ければよいか分かるように、札は最初から見せておく。
 * 外した札は選べなくなるが、残りの札で続けられる。
 */
import React from 'react';
import styled from 'styled-components';
import type { Yokai } from '../domain/roster';
import { SEAL_LABELS, SEAL_THRESHOLDS } from '../domain/seal';
import type { Seal } from '../domain/seal';
import { MISS_TEXT, RECOPY_MISS_TEXT } from '../domain/texts';
import type { GuessOutcome } from './game-reducer';
import { InkMark } from './InkMarks';
import { COLORS, COMPACT_MAX_WIDTH_PX } from './theme';

type MitatePanelProps = {
  /** 盤の上の知らせから、この欄へ移るときの行き先 */
  readonly panelRef?: React.Ref<HTMLDivElement>;
  /** 札に出す妖怪。左から出す順 */
  readonly candidates: ReadonlyArray<Yokai>;
  /** 当てた妖怪の id。まだ当てていなければ無い */
  readonly hitId: string | undefined;
  /** 外した妖怪の id */
  readonly missedIds: ReadonlyArray<string>;
  /** 見立てが開くまでに、あと塗るマスの数。0 なら開いている */
  readonly remaining: number;
  readonly lastGuess: GuessOutcome | undefined;
  /** いま当てたときの朱印の目安 */
  readonly forecast: Seal;
  /** この盤の見立てを、一度でも外したか */
  readonly missed: boolean;
  /** 写し直しているときの、前に押した朱印。はじめて写しているときは無い */
  readonly keptSeal?: Seal;
  readonly onGuess: (yokaiId: string) => void;
};

const describeOutcome = (outcome: GuessOutcome, keptSeal: Seal | undefined): string => {
  if (outcome === 'hit') return '見立てどおり';
  return keptSeal === undefined ? MISS_TEXT : RECOPY_MISS_TEXT;
};

const toPercent = (ratio: number): string => `${Math.round(ratio * 100)}%`;

const FORECAST_RANGES: Readonly<Record<Seal, string>> = {
  kinshu: `塗りが${toPercent(SEAL_THRESHOLDS.shu)}に届くまで`,
  shu: `塗りが${toPercent(SEAL_THRESHOLDS.sumi)}に届くまで`,
  sumi: `塗りが${toPercent(SEAL_THRESHOLDS.sumi)}以上`,
};

const describeForecast = (forecast: Seal, missed: boolean, keptSeal: Seal | undefined): string => {
  if (!missed) return `いま当てれば${SEAL_LABELS[forecast]}（${FORECAST_RANGES[forecast]}）`;
  return keptSeal === undefined
    ? `一度外したので、この絵の朱印は${SEAL_LABELS.sumi}になる`
    : `一度外したので、朱印は前の${SEAL_LABELS[keptSeal]}のまま`;
};

const Panel = styled.div`
  scroll-margin: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
  max-width: 420px;
  margin-top: 6px;
  outline: none;
`;

// 押した瞬間に決まるので、札は大きく、間を広く取る。幅は3枚で等しく分け、書体が届いても動かないようにする
const Cards = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  box-sizing: border-box;
  width: 100%;
  padding: 0 4px;
`;

const Card = styled.button`
  position: relative;
  height: 56px;
  padding: 0;
  border: 2px solid ${COLORS.washi};
  border-radius: 4px;
  background: ${COLORS.washi};
  color: ${COLORS.shikkoku};
  font-size: 1rem;
  font-weight: bold;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;

  &:focus-visible {
    outline: 3px solid ${COLORS.shu};
    outline-offset: 2px;
  }

  /* まだ開いていない札と、当てたあとに残った札。名前は読めるままにする */
  &:disabled {
    border-style: dashed;
    background: ${COLORS.shikkoku};
    color: ${COLORS.washi};
    font-weight: normal;
    cursor: default;
  }

  &[data-outcome='hit'] {
    border: 2px solid ${COLORS.shu};
    background: ${COLORS.washi};
    color: ${COLORS.shikkoku};
    font-weight: bold;
  }

  &[data-outcome='miss'] {
    border-style: solid;
    border-color: ${COLORS.sumi};
    background: ${COLORS.washiDim};
    color: ${COLORS.shikkoku};
    text-decoration: line-through;
  }
`;

// 札の右下の角に少しはみ出させ、名前には重ねない
const Corner = styled.span`
  position: absolute;
  right: -7px;
  bottom: -7px;
  display: flex;

  /* 墨は暗い地に溶けるので、札の中に収める */
  &[data-outcome='miss'] {
    right: 3px;
    bottom: 3px;
  }
`;

// 残りの数、朱印の目安、見立ての結果のどれか。幅の狭い画面では、外したときの一言が2行になるので、その分を先に空けておく
const Note = styled.p`
  min-height: 1.5em;
  margin: 0;
  font-size: 0.875rem;

  @media (max-width: ${COMPACT_MAX_WIDTH_PX}px) {
    min-height: 3em;
  }
`;

const MitatePanel: React.FC<MitatePanelProps> = ({
  panelRef,
  candidates,
  hitId,
  missedIds,
  remaining,
  lastGuess,
  forecast,
  missed,
  keptSeal,
  onGuess,
}) => {
  const waiting = remaining > 0;
  const closed = hitId !== undefined;
  // 開くまでは残りのマスの数を、見立てた直後は結果を、まだ見立てられるあいだは朱印の目安を出す
  const forecastNote = closed ? describeOutcome('hit', keptSeal) : describeForecast(forecast, missed, keptSeal);
  const openNote = lastGuess === undefined ? forecastNote : describeOutcome(lastGuess, keptSeal);
  const note = waiting ? `あと${remaining}マス塗ると、見立てられる` : openNote;

  const findOutcome = (id: string): GuessOutcome | undefined => {
    if (id === hitId) return 'hit';
    return missedIds.includes(id) ? 'miss' : undefined;
  };

  return (
    <Panel ref={panelRef} role="group" aria-label="見立て" tabIndex={-1}>
      <Cards>
        {candidates.map(({ id, name, card }) => {
          const outcome = findOutcome(id);
          return (
            <Card
              key={id}
              type="button"
              data-outcome={outcome}
              disabled={waiting || closed || outcome !== undefined}
              onClick={() => onGuess(id)}
            >
              {name}
              {outcome !== undefined && (
                <Corner data-outcome={outcome}>
                  <InkMark outcome={outcome} card={card} size={24} />
                </Corner>
              )}
            </Card>
          );
        })}
      </Cards>
      {/* 残りの数は1マスごとに変わるので読み上げず、開いたところから読み上げる */}
      <Note aria-live={waiting ? 'off' : 'polite'}>{note}</Note>
    </Panel>
  );
};

export default MitatePanel;
