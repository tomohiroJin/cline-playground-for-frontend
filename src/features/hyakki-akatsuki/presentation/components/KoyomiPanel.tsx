/**
 * 暦の画面。今夜の日付の月を、ひと月ぶんの暦として見せる。
 * 百鬼夜行日（大行列の夜）と、今夜、遊んだ日の得点が分かる。
 * 百鬼夜行日は色だけで示さず、「百」の印と枠の形を重ねる。
 */
import React from 'react';
import styled from 'styled-components';
import type { DailyRecord, Tonight } from '../../application/daily';
import {
  dayKanshiOf,
  daysInMonth,
  isHyakkiYagyoDay,
  nextHyakkiYagyoDayAfter,
  toDateKey,
  weekdayOf,
  yagyoBranchOf,
} from '../../domain/calendar';
import type { CalendarDate } from '../../domain/calendar';
import { COLORS } from '../colors';
import { MINCHO } from '../yokai-fuda';

const Panel = styled.section`
  width: min(92vw, 420px);
  padding: 12px;
  box-sizing: border-box;
  border: 1px solid ${COLORS.sumi};
  border-radius: 8px;
  background: ${COLORS.kuro};
  text-align: left;
`;

const Heading = styled.h2`
  margin: 0 0 4px;
  font-family: ${MINCHO};
  font-size: 1.125rem;
`;

const Lead = styled.p`
  margin: 0 0 8px;
  font-size: 0.875rem;
  line-height: 1.7;
`;

const Foot = styled.p`
  margin: 8px 0 0;
  font-size: 0.8125rem;
  line-height: 1.6;
`;

const Month = styled.ol`
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const Weekday = styled.li`
  font-size: 0.75rem;
  text-align: center;
`;

const Day = styled.li<{ $yagyo: boolean; $today: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 52px;
  padding: 2px 0;
  box-sizing: border-box;
  /* 百鬼夜行日は二重の枠、今夜は太い枠と丸い角（色だけに頼らない） */
  border-style: ${({ $yagyo }) => ($yagyo ? 'double' : 'solid')};
  border-width: ${({ $yagyo, $today }) => ($yagyo ? 4 : $today ? 2 : 1)}px;
  border-color: ${({ $yagyo, $today }) => ($yagyo ? COLORS.shu : $today ? COLORS.kinari : COLORS.sumi)};
  border-radius: ${({ $today }) => ($today ? 8 : 2)}px;
  background: ${COLORS.shikkoku};
  font-size: 0.75rem;
  line-height: 1.3;
`;

const DayNumber = styled.span`
  font-size: 0.9375rem;
`;

const Branch = styled.span`
  font-family: ${MINCHO};
`;

const YagyoMark = styled.span`
  color: ${COLORS.shu};
  font-family: ${MINCHO};
  font-weight: 700;
`;

const WEEKDAYS = [...'日月火水木金土'];

const describeDay = (date: CalendarDate): string => `${date.month}月${date.day}日`;

type DayView = {
  readonly date: CalendarDate;
  readonly key: string;
  readonly kanshi: string;
  readonly branch: string;
  readonly isYagyo: boolean;
  readonly isToday: boolean;
  readonly score: number | undefined;
};

const toDayViews = (tonight: Tonight, daily: DailyRecord): ReadonlyArray<DayView> => {
  const { year, month } = tonight.date;
  return Array.from({ length: daysInMonth(year, month) }, (_, index): DayView => {
    const date = { year, month, day: index + 1 };
    const key = toDateKey(date);
    const { name, branch } = dayKanshiOf(date);
    return {
      date,
      key,
      kanshi: name,
      branch,
      isYagyo: isHyakkiYagyoDay(date),
      isToday: key === tonight.dateKey,
      score: daily[key]?.score,
    };
  });
};

const describeDayView = (view: DayView): string =>
  [
    `${view.date.day}日`,
    view.kanshi,
    view.isYagyo ? '百鬼夜行日' : '',
    view.isToday ? '今夜' : '',
    view.score === undefined ? '' : `${view.score}点`,
  ]
    .filter((part) => part !== '')
    .join('、');

type KoyomiPanelProps = {
  /** 今夜（暦に出す月と、今夜の印を決める） */
  readonly tonight: Tonight;
  /** 日替わりの記録（遊んだ日の得点を出す） */
  readonly daily: DailyRecord;
};

export const KoyomiPanel: React.FC<KoyomiPanelProps> = ({ tonight, daily }) => {
  const { year, month } = tonight.date;
  const days = toDayViews(tonight, daily);
  const next = nextHyakkiYagyoDayAfter(tonight.date);
  return (
    <Panel aria-label="暦" data-testid="koyomi">
      <Heading>
        暦　{year}年{month}月
      </Heading>
      <Lead>
        今夜は<span data-testid="koyomi-kanshi">{tonight.kanshi}</span>の日。節気で数えた月は{tonight.setsuMonth}月で、
        <span data-testid="koyomi-branch">{yagyoBranchOf(tonight.setsuMonth)}</span>
        の日が百鬼夜行日に当たる（一説）。
        {tonight.isYagyoDay ? '今夜が、その日。行列は、どの刻も1体多い。' : ''}次の百鬼夜行日は
        <span data-testid="koyomi-next">{describeDay(next)}</span>。
        {tonight.isApproximate && <span data-testid="koyomi-approximate">この年の節気の日付は、近い年の日付で代えた近似。</span>}
      </Lead>
      <Month aria-label={`${year}年${month}月`}>
        {WEEKDAYS.map((weekday) => (
          <Weekday key={weekday} aria-hidden="true">
            {weekday}
          </Weekday>
        ))}
        {Array.from({ length: weekdayOf({ year, month, day: 1 }) }, (_, index) => (
          <li key={`blank-${index}`} aria-hidden="true" />
        ))}
        {days.map((view) => (
          <Day
            key={view.key}
            aria-label={describeDayView(view)}
            aria-current={view.isToday ? 'date' : undefined}
            data-day={view.date.day}
            data-yagyo={view.isYagyo ? 'true' : undefined}
            data-today={view.isToday ? 'true' : undefined}
            $yagyo={view.isYagyo}
            $today={view.isToday}
          >
            <DayNumber aria-hidden="true">{view.date.day}</DayNumber>
            <Branch aria-hidden="true">
              {view.branch}
              {view.isYagyo && <YagyoMark>百</YagyoMark>}
            </Branch>
            {view.score !== undefined && (
              <span aria-hidden="true" data-testid="koyomi-score">
                {view.score}
              </span>
            )}
          </Day>
        ))}
      </Month>
      <Foot>
        「百」と二重の枠が百鬼夜行日（大行列の夜）。太い枠が今夜。数字は、その夜のいちばん良い得点。
      </Foot>
    </Panel>
  );
};
