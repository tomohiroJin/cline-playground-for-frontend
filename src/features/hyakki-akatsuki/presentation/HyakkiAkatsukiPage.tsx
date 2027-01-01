/**
 * 百鬼うつし・暁 ― 辻をやり過ごす
 * 四刻（亥・子・丑・寅）の盤面を番号（シード）から作り、行列と辻の妖怪をやり過ごしながら形を見覚えて、夜明けまで生き延びる。
 *
 * ふだんは「今夜の盤面」（日付から番号が決まる。百鬼夜行日は大行列）を出す。
 * 「別の盤面」や URL の ?seed= では、日付と関わりのない稽古の盤面になる。
 * 日付は、端末の現地日付。URL の ?date=2027-01-01 か、部品の readToday で差し替えられる。
 * 開いたときに、導入の2場面と亥の刻の場面を続けて出す（「辻へ出る」で、まとめて飛ばせる）。
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import styled from 'styled-components';
import { isNightOf, restoreNight, savedNightOf } from '../application/night-save';
import type { NightPlace } from '../application/night-save';
import { firstPracticeSeedOf, mergeDaily, tonightOf } from '../application/daily';
import type { Tonight } from '../application/daily';
import { nightStatusOf } from '../application/session';
import type { Session } from '../application/session';
import { parseDateKey } from '../domain/calendar';
import type { CalendarDate } from '../domain/calendar';
import { adoptNight } from '../domain/evaluate';
import { replayHourScores } from '../domain/hour-scores';
import type { BestNight } from '../domain/hour-scores';
import { HOUR_IDS, HOUR_RULES } from '../domain/rules';
import type { HourId } from '../domain/rules';
import { solveNightSteps } from '../domain/solver';
import { HOUR_CALLS, HOUR_SCENES, introScenesOf } from '../domain/story';
import { dailyStorage } from '../infrastructure/daily-storage';
import { edokoroStorage } from '../infrastructure/edokoro-storage';
import { nightStorage } from '../infrastructure/night-storage';
import { playLogStorage } from '../infrastructure/play-log-storage';
import { recordStorage } from '../infrastructure/record-storage';
import { soundStorage } from '../infrastructure/sound-storage';
import { manifest } from '../manifest';
import { COLORS } from './colors';
import { AkatsukiGame } from './components/AkatsukiGame';
import { KoyomiPanel } from './components/KoyomiPanel';
import { OpeningByobu } from './components/OpeningByobu';
import { SceneView } from './components/SceneView';
import type { NightKeeper } from './hooks/use-akatsuki-game';
import { useFloorArt } from './hooks/use-floor-art';
import { useNightSound } from './hooks/use-night-sound';
import { readDeviceToday } from './today';
import { MINCHO } from './yokai-fuda';

const Screen = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  min-height: 100vh;
  /* いちばん上の行（今夜の日付と「暦」）は、サイト共通の「戻る」ボタンの横に置く */
  padding: 12px 16px 24px;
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

const TonightBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: min(92vw, 420px);
  min-height: 44px;
  box-sizing: border-box;
  text-align: left;
  /* 文書の順は題名が先。見た目では、題名の上（「戻る」ボタンの横）に置く */
  order: -1;

  /* 幅の狭い画面では、左上の「戻る」ボタン（幅 40px）と重ならないよう、そのぶん右へ寄せる */
  @media (max-width: 560px) {
    padding-left: 44px;
  }
`;

const TonightLabel = styled.p`
  margin: 0;
  font-size: 0.8125rem;
  line-height: 1.5;

  /* 幅の狭い画面では、横のボタンが3つになっても行の高さ（44px）に収まるよう、3行まで入る字の大きさにする */
  @media (max-width: 430px) {
    font-size: 0.75rem;
    line-height: 1.2;
  }
`;

// 折り返すときは、日付・干支・得点などのまとまりの切れ目で折る
const Phrase = styled.span`
  display: inline-block;
`;

const GrandMark = styled.strong`
  display: inline-block;
  margin-left: 0.5em;
  color: ${COLORS.shu};
  font-family: ${MINCHO};
`;

const TonightScore = styled.span`
  display: inline-block;
  margin-left: 0.5em;
`;

const BarButtons = styled.div`
  display: flex;
  flex: none;
  gap: 6px;
`;

const BarButton = styled.button`
  min-width: 48px;
  min-height: 44px;
  padding: 4px 10px;
  border: 1px solid ${COLORS.kinari};
  border-radius: 8px;
  background: ${COLORS.kuro};
  color: ${COLORS.kinari};
  font-size: 0.9375rem;
  cursor: pointer;
`;

// 切ってあるときは枠を沈める（「入」「切」の字が替わるので、色だけでは示さない）
const SoundSwitch = styled(BarButton)<{ $isOn: boolean }>`
  min-width: 56px;
  border-color: ${({ $isOn }) => ($isOn ? COLORS.kinari : COLORS.sumi)};
  white-space: nowrap;

  @media (max-width: 430px) {
    min-width: 48px;
    padding: 4px;
  }
`;

const MAX_SEED = 0xffffffff;

const parseSeed = (raw: string | null): number | undefined => {
  const seed = raw === null || raw.trim() === '' ? NaN : Number(raw);
  return Number.isInteger(seed) && seed >= 0 && seed <= MAX_SEED ? seed : undefined;
};

const readSearchParam = (name: string): string | null => new URLSearchParams(window.location.search).get(name);

const nextSeedOf = (seed: number): number => (seed >= MAX_SEED ? 0 : seed + 1);

/** 稽古の盤面の番号。undefined なら、今夜の盤面 */
type PracticeSeed = number | undefined;

const describeDate = ({ year, month, day }: CalendarDate): string => `${year}年${month}月${day}日`;

// 「別の盤面」で移った稽古の盤面は URL に番号が残らないので、同じ日の途中の夜から番号を取り戻す
const unfinishedPracticeSeedOf = (tonight: Tonight): PracticeSeed => {
  const saved = nightStorage.load();
  return saved?.mode === 'practice' && saved.date === tonight.dateKey ? saved.seed : undefined;
};

const hourOf = ({ hourIndex }: Session): HourId => HOUR_IDS[hourIndex];

// 例: 「子の刻。東洞院。残り 9 手」
const describeResumed = (session: Session): string => {
  const hour = hourOf(session);
  const left = HOUR_RULES[hour].turnLimit - session.game.step;
  return `${HOUR_CALLS[hour]}${nightStatusOf(session) === 'hour-cleared' ? '' : `残り ${left} 手`}`;
};

type HyakkiAkatsukiPageProps = {
  /** 今日の日付の読み方（テストで差し替える）。指定しなければ、端末の現地日付 */
  readonly readToday?: () => CalendarDate;
};

const HyakkiAkatsukiPage: React.FC<HyakkiAkatsukiPageProps> = ({ readToday = readDeviceToday }) => {
  // 今夜は、開いたときに1度だけ決める（遊んでいる途中で日付が変わっても、盤面は替えない）
  const [tonight] = useState((): Tonight => tonightOf(parseDateKey(readSearchParam('date') ?? '') ?? readToday()));
  const [practiceSeed, setPracticeSeed] = useState((): PracticeSeed => parseSeed(readSearchParam('seed')) ?? unfinishedPracticeSeedOf(tonight));
  const isTonight = practiceSeed === undefined;
  const seed = practiceSeed ?? tonight.seed;
  const scale = isTonight ? tonight.scale : 'usual';
  const boards = useMemo(() => adoptNight(seed, scale)?.map(({ board }) => board), [seed, scale]);
  // 途中の夜: 同じ日の同じ盤面なら、続きから始める。壊れた保存なら、黙って亥の刻から
  const place = useMemo((): NightPlace => ({ date: tonight.dateKey, mode: isTonight ? 'tonight' : 'practice' }), [tonight.dateKey, isTonight]);
  const restored = useMemo(() => {
    const saved = nightStorage.load();
    return boards && saved && isNightOf(saved, place, seed) ? restoreNight(boards, saved) : undefined;
  }, [boards, place, seed]);
  const discardNight = useCallback((): void => {
    const saved = nightStorage.load();
    // ほかの盤面の続きは消さない
    if (saved && isNightOf(saved, place, seed)) nightStorage.clear();
  }, [place, seed]);
  const keeper = useMemo(
    (): NightKeeper => ({
      keep: ({ session, seenBefore }) => {
        const saved = savedNightOf(session, place, seenBefore);
        if (saved) nightStorage.save(saved);
        else discardNight();
      },
      discard: discardNight,
    }),
    [place, discardNight]
  );
  const floors = useFloorArt();
  const { sound, isOn: isSoundOn, toggle: toggleSound } = useNightSound(soundStorage);
  // 今夜の最善点は数えるのに時間がかかるので、夜が終わってから、小分けに数える（1度数えたら、覚えておく）
  const countBestScore = useMemo(() => {
    const cache: { night?: BestNight } = {};
    return function* countInSlices(): Generator<undefined, BestNight, undefined> {
      if (cache.night) return cache.night;
      const solved = boards && (yield* solveNightSteps(boards));
      cache.night = solved ? { score: solved.score, hours: replayHourScores(boards, solved.routes) } : { score: 0, hours: [] };
      return cache.night;
    };
  }, [boards]);
  const goToNextBoard = (): void => {
    discardNight();
    setPracticeSeed((current) => (current === undefined ? firstPracticeSeedOf(tonight) : nextSeedOf(current)));
  };
  const goToTonight = (): void => {
    discardNight();
    setPracticeSeed(undefined);
  };
  // 遊び始める前に続けて出す場面。開いたときの屏風で決める。続きからなら、その刻の場面だけ
  const [openingRecord] = useState(recordStorage.load);
  const [resumed] = useState(() => restored?.session);
  const [openingScenes] = useState(() =>
    resumed ? [HOUR_SCENES[hourOf(resumed)]] : [...introScenesOf(openingRecord.seen.length), HOUR_SCENES.boar]
  );
  // 遊び始める前の場面の、何番目か。出しきったら、盤面に替える
  const [openingIndex, setOpeningIndex] = useState(0);
  const isLastOpening = openingIndex === openingScenes.length - 1;
  const leaveOpening = (): void => setOpeningIndex(openingScenes.length);
  const [isKoyomiOpen, setIsKoyomiOpen] = useState(false);

  // 今夜の盤面で夜が終わったら、その日の記録に残す（稽古の盤面は残さない）
  const [loadedDaily] = useState(dailyStorage.load);
  const [daily, setDaily] = useState(loadedDaily);
  const recordTonight = useCallback(
    (session: Session): void => setDaily((current) => mergeDaily(current, tonight.dateKey, session)),
    [tonight.dateKey]
  );
  useEffect(() => {
    if (daily !== loadedDaily) dailyStorage.save(daily);
  }, [daily, loadedDaily]);
  const tonightScore = daily[tonight.dateKey]?.score;

  return (
    <Screen>
      <Title>{manifest.title}</Title>
      <TonightBar>
        <TonightLabel data-testid="tonight" data-date={tonight.dateKey} data-scale={scale} data-mode={isTonight ? 'tonight' : 'practice'}>
          <Phrase>{describeDate(tonight.date)}</Phrase> <Phrase>{tonight.kanshi}の日</Phrase>
          <br />
          <Phrase>{isTonight ? '今夜の盤面' : '稽古の盤面'}</Phrase>
          {isTonight && tonight.isYagyoDay && <GrandMark>百鬼夜行日 ― 大行列</GrandMark>}
          {isTonight && tonightScore !== undefined && (
            <TonightScore>
              記録 <span data-testid="tonight-score">{tonightScore}</span> 点
            </TonightScore>
          )}
        </TonightLabel>
        <BarButtons>
          {!isTonight && (
            <BarButton type="button" onClick={goToTonight}>
              今夜へ
            </BarButton>
          )}
          <SoundSwitch type="button" role="switch" aria-checked={isSoundOn} aria-label="音" $isOn={isSoundOn} onClick={toggleSound}>
            音 {isSoundOn ? '入' : '切'}
          </SoundSwitch>
          <BarButton type="button" aria-expanded={isKoyomiOpen} onClick={() => setIsKoyomiOpen((isOpen) => !isOpen)}>
            暦
          </BarButton>
        </BarButtons>
      </TonightBar>
      {isKoyomiOpen && <KoyomiPanel tonight={tonight} daily={daily} />}
      {openingIndex < openingScenes.length ? (
        <SceneView
          scene={openingScenes[openingIndex]}
          heading={resumed ? describeResumed(resumed) : isLastOpening ? HOUR_CALLS.boar : undefined}
          nextLabel={resumed ? '続きから' : isLastOpening ? '辻へ出る' : '次へ'}
          extra={!resumed && openingIndex === 0 && openingRecord.seen.length > 0 ? <OpeningByobu record={openingRecord} /> : undefined}
          onNext={() => setOpeningIndex((index) => index + 1)}
          skip={isLastOpening ? undefined : { label: '辻へ出る', onSkip: leaveOpening }}
        />
      ) : boards ? (
        <AkatsukiGame
          // 盤面が替わったら、状態を最初から作り直す
          key={`${seed}-${scale}`}
          boards={boards}
          bestScore={countBestScore}
          seed={seed}
          repository={playLogStorage}
          records={recordStorage}
          edokoro={edokoroStorage}
          showDevLog={readSearchParam('dev') === '1'}
          onNextBoard={goToNextBoard}
          onNightOver={isTonight ? recordTonight : undefined}
          restored={restored}
          keeper={keeper}
          floors={floors}
          sound={sound}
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
