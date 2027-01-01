import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import HyakkiAkatsukiPage from './HyakkiAkatsukiPage';
import type { CalendarDate } from '../domain/calendar';
import { HOUR_SCENES, INTRO_SCENES, INTRO_WITH_FULL_BYOBU, ZUKAN_NOTES } from '../domain/story';
import { DAILY_KEY } from '../infrastructure/daily-storage';
import { NIGHT_KEY } from '../infrastructure/night-storage';
import { PLAY_LOG_KEY } from '../infrastructure/play-log-storage';
import { RECORD_KEY } from '../infrastructure/record-storage';
import { SOUND_KEY } from '../infrastructure/sound-storage';
import { installFakeAudio } from '../audio-test-helpers';
import type { FakeAudio } from '../audio-test-helpers';

const positionOf = (selector: string): string | undefined => {
  const cell = document.querySelector(selector)?.closest<HTMLElement>('[data-x]');
  return cell ? `${cell.dataset.x},${cell.dataset.y}` : undefined;
};

const oniPosition = (): string | undefined => positionOf('[data-piece="yokai"][data-yokai="oni"]');
const seedLabel = (): HTMLElement => screen.getByTestId('seed');

const SYMBOL_KEYS: Readonly<Record<string, string>> = { '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight' };

const playSequence = (sequence: string): void =>
  [...sequence].forEach((symbol) =>
    symbol === '・'
      ? fireEvent.click(screen.getByRole('button', { name: 'どっこいしょ' }))
      : fireEvent.keyDown(window, { key: SYMBOL_KEYS[symbol] })
  );

const leaveIntro = (): boolean => fireEvent.click(screen.getByRole('button', { name: '辻へ出る' }));

/** 子の刻へ進み、刻の場面を飛ばす */
const goToRatHour = (): void => {
  fireEvent.click(screen.getByRole('button', { name: '子の刻へ' }));
  fireEvent.click(screen.getByRole('button', { name: '辻へ出る' }));
};

/** ページを開く。導入は、確かめるテストのほかでは飛ばす */
const openWith = (search: string, options: { readonly keepIntro?: boolean; readonly today?: CalendarDate } = {}): void => {
  window.history.replaceState({}, '', `/hyakki-akatsuki${search}`);
  render(<HyakkiAkatsukiPage readToday={() => options.today ?? CHRISTMAS} />);
  if (!options.keepIntro) leaveIntro();
};

const CHRISTMAS: CalendarDate = { year: 2026, month: 12, day: 25 };
const NEW_YEAR: CalendarDate = { year: 2027, month: 1, day: 1 };
const tonightLabel = (): HTMLElement => screen.getByTestId('tonight');

/** 途中の夜を残せるようになる前の main のビルドで、2026-12-25 の夜を遊んで（子の刻で見つかり、「もう一度」で2手）、実際に書かれた値。ログは手番を間引いた */
const SAVED_BY_MAIN: Readonly<Record<string, string>> = {
  'hyakki-akatsuki:v1:edokoro':
    '{"told":3}',
  'hyakki-akatsuki:v1':
    '{"seen":["kasa","me","kitsune"],"highScore":410,"bestNight":{"memorized":3,"reach":11}}',
  'hyakki-akatsuki:v1:play-log':
    '[{"id":"myc3jmuq-1","seed":20261225,"status":"caught","score":410,"turns":[{"hour":"boar","step":1,"action":"down","safeMoves":4,"memorizeMoves":0,"sighted":[]},{"hour":"boar","step":4,"action":"up","safeMoves":5,"memorizeMoves":1,"sighted":["kasa"]},{"hour":"rat","step":4,"action":"wait","safeMoves":2,"memorizeMoves":0,"sighted":[]}]},{"id":"myc3jmuq-2","seed":20261225,"status":"playing","score":0,"turns":[{"hour":"boar","step":1,"action":"down","safeMoves":4,"memorizeMoves":0,"sighted":[]},{"hour":"boar","step":2,"action":"down","safeMoves":2,"memorizeMoves":0,"sighted":[]}]}]',
  'hyakki-akatsuki:v1:daily':
    '{"2026-12-25":{"score":410,"result":"caught"}}',
};

describe('HyakkiAkatsukiPage（シードから作った盤面で遊ぶ）', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('題名を見出しとして表示する', () => {
    openWith('?seed=20261225');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('百鬼うつし・暁 ― 辻をやり過ごす');
  });

  describe('導入', () => {
    const scene = (): HTMLElement | null => screen.queryByTestId('scene');
    const sceneText = (): HTMLElement => screen.getByTestId('scene-text');

    it('十二扇がそろった保存データで開くと、白い屏風の文も絵も出さず、そろった人の導入から始まる', () => {
      const seen = ['oni', 'hi', 'kasa', 'biwa', 'wa', 'me', 'kubi', 'kitsune', 'neko', 'okami', 'ten', 'nue'];
      localStorage.setItem(RECORD_KEY, JSON.stringify({ seen, highScore: 1530 }));
      openWith('?seed=20261225', { keepIntro: true });

      expect(sceneText()).toHaveTextContent(INTRO_WITH_FULL_BYOBU.text);
      expect(document.querySelector('[data-art="intro-soroi"]')).toBeInTheDocument();
      expect(document.querySelector('[data-art="intro-byobu"]')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '次へ' }));
      expect(sceneText()).toHaveTextContent(INTRO_SCENES[1].text);
    });

    it('導入の2場面と亥の刻の場面を、1つずつ送って、亥の刻の盤面に入る', () => {
      openWith('?seed=20261225', { keepIntro: true });
      expect(document.querySelector('[data-x]')).not.toBeInTheDocument();

      expect(sceneText()).toHaveTextContent(INTRO_SCENES[0].text);
      fireEvent.click(screen.getByRole('button', { name: '次へ' }));
      expect(sceneText()).toHaveTextContent(INTRO_SCENES[1].text);
      expect(screen.getByRole('button', { name: '次へ' })).toHaveFocus();
      fireEvent.click(screen.getByRole('button', { name: '次へ' }));
      expect(sceneText()).toHaveTextContent(HOUR_SCENES.boar.text);
      expect(screen.queryByRole('button', { name: '次へ' })).not.toBeInTheDocument();
      leaveIntro();

      expect(scene()).not.toBeInTheDocument();
      expect(screen.getByTestId('hour')).toHaveTextContent('亥の刻。美福門の前。');
      expect(document.querySelectorAll('[data-x]')).toHaveLength(49);
    });

    it.each([
      ['「辻へ出る」', (): boolean => leaveIntro()],
      ['Esc', (): boolean => fireEvent.keyDown(window, { key: 'Escape' })],
    ])('%s で、まとめて飛ばせる', (_name, skip) => {
      openWith('?seed=20261225', { keepIntro: true });

      skip();

      expect(scene()).not.toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent('残り 12 手');
    });

    it('矢印キーで送っても、押しっぱなしにしても、盤面の1手にならない', () => {
      openWith('?seed=20261225', { keepIntro: true });

      ['ArrowDown', 'ArrowDown', 'ArrowDown'].forEach((key) => fireEvent.keyDown(window, { key }));
      fireEvent.keyDown(window, { key: 'ArrowDown', repeat: true });

      expect(scene()).not.toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent('残り 12 手');
    });

    it('「別の盤面」や「もう一度」では、導入をもう一度出さない', () => {
      openWith('?seed=20261225');

      fireEvent.click(screen.getByRole('button', { name: '別の盤面' }));
      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));

      expect(scene()).not.toBeInTheDocument();
    });
  });

  describe('屏風と記録の保存', () => {
    it('見覚えた形を localStorage の hyakki-akatsuki:v1 に残し、開き直しても屏風で読める', () => {
      openWith('?seed=20261225');
      playSequence('↓↓→↑');
      expect(JSON.parse(localStorage.getItem(RECORD_KEY) ?? '{}')).toEqual({ seen: ['kasa'], highScore: 0 });

      cleanup();
      openWith('?seed=7');
      fireEvent.click(screen.getByRole('button', { name: '屏風' }));

      fireEvent.click(screen.getByRole('button', { name: '三番目の扇、傘' }));
      expect(screen.getByTestId('fan-detail')).toHaveTextContent('足の数は覚えていない。');
      expect(screen.getByTestId('seen-count')).toHaveTextContent('1');
    });

    it('今までの版が残した保存データ（図鑑・最高点・暦・ログ）を、そのまま読んで続けられる', () => {
      const oldRecord = { seen: ['oni', 'hi', 'kasa', 'me'], highScore: 1530 };
      const oldDaily = { '2026-12-24': { score: 1530, result: 'survived' } };
      const oldLog = {
        id: 'abc-1',
        seed: 20261224,
        status: 'survived',
        score: 1530,
        turns: [{ hour: 'boar', step: 1, action: 'down', safeMoves: 4, memorizeMoves: 0, sighted: [] }],
      };
      localStorage.setItem(RECORD_KEY, JSON.stringify(oldRecord));
      localStorage.setItem(DAILY_KEY, JSON.stringify(oldDaily));
      localStorage.setItem(PLAY_LOG_KEY, JSON.stringify([oldLog]));

      openWith('');
      playSequence('↓');
      fireEvent.click(screen.getByRole('button', { name: '屏風' }));
      expect(screen.getByTestId('seen-count')).toHaveTextContent('4');
      expect(screen.getByTestId('high-score')).toHaveTextContent('1530');
      expect(screen.getByRole('button', { name: '三扇 ちがう' })).toBeEnabled();
      fireEvent.click(screen.getByRole('button', { name: '二番目の扇、火' }));
      expect(screen.getByTestId('fan-detail')).toHaveTextContent(ZUKAN_NOTES.hi);
      fireEvent.click(screen.getByRole('button', { name: '暦' }));
      expect(document.querySelector('[data-day="24"]')).toHaveTextContent('1530');

      expect(JSON.parse(localStorage.getItem(RECORD_KEY) ?? 'null')).toEqual(oldRecord);
      expect(JSON.parse(localStorage.getItem(DAILY_KEY) ?? 'null')).toEqual(oldDaily);
      expect(JSON.parse(localStorage.getItem(PLAY_LOG_KEY) ?? '[]')).toEqual([oldLog, expect.objectContaining({ seed: 20261225 })]);
    });

    it('保存してあった値が壊れていたら、捨てて初期状態から始める', () => {
      localStorage.setItem(RECORD_KEY, '{"seen":"こわれた"}');

      openWith('?seed=20261225');
      fireEvent.click(screen.getByRole('button', { name: '屏風' }));

      expect(screen.getByTestId('seen-count')).toHaveTextContent('0');
      expect(screen.getByTestId('high-score')).toHaveTextContent('0');
      expect(localStorage.getItem(RECORD_KEY)).toBeNull();
    });
  });

  describe('URL の seed', () => {
    it('seed で指定した番号の盤面を作る', () => {
      openWith('?seed=20261225');

      // この番号の道筋は T字で、鬼は右端の3行目から入る
      expect(seedLabel()).toHaveTextContent('20261225');
      expect(oniPosition()).toBe('6,3');
    });

    it('同じ番号なら、同じ入力列で同じ結果になる（亥の刻を 410 点で生き延び、子の刻へ進める）', () => {
      openWith('?seed=20261225');
      expect(screen.getByTestId('hour')).toHaveTextContent('亥の刻。美福門の前。（1/4）');

      playSequence('↓↓→↑・・→→↑↑・↑');

      expect(screen.getByRole('status')).toHaveTextContent('亥の刻、12手を生き延びた。');
      expect(screen.getByTestId('score')).toHaveTextContent('410');
      // 夜はまだ続くので、今夜の最善点は出さない
      expect(screen.queryByTestId('best-score')).not.toBeInTheDocument();

      goToRatHour();

      expect(screen.getByTestId('hour')).toHaveTextContent('子の刻。東洞院。（2/4）');
      expect(screen.getByRole('status')).toHaveTextContent('残り 14 手');
      expect(screen.getByTestId('score')).toHaveTextContent('410');
      // 子の刻の辻には、鬼火（四角い枠）がいる
      expect(document.querySelector('[data-yokai="hi"]')).toHaveAttribute('data-kind', 'tsuji');
    });

    it.each(['?seed=abc', '?seed=-1', '?seed=1.5', '?seed=', '?seed=4294967296'])(
      '%s のように番号として読めないときは、今夜の盤面にする',
      (search) => {
        openWith(search);

        expect(seedLabel()).toHaveTextContent('20261225');
        expect(tonightLabel()).toHaveAttribute('data-mode', 'tonight');
      }
    );

    it('seed を指定した盤面は、稽古の盤面（日付と関わりがなく、行列はふだんの数）', () => {
      openWith('?seed=20270101', { today: NEW_YEAR });

      expect(tonightLabel()).toHaveAttribute('data-mode', 'practice');
      expect(tonightLabel()).toHaveAttribute('data-scale', 'usual');
      expect(tonightLabel()).toHaveTextContent('稽古の盤面');
    });
  });

  describe('今夜の盤面（日替わり）', () => {
    it('seed の指定がなければ、今日の日付から番号を決める', () => {
      openWith('');

      expect(seedLabel()).toHaveTextContent('20261225');
      expect(tonightLabel()).toHaveTextContent('2026年12月25日 癸酉の日');
      expect(tonightLabel()).toHaveTextContent('今夜の盤面');
      expect(tonightLabel()).toHaveAttribute('data-date', '2026-12-25');
      expect(document.querySelectorAll('[data-x][data-y]')).toHaveLength(49);
    });

    it('同じ日に開き直せば、同じ盤面になる', () => {
      openWith('');
      const first = [oniPosition(), seedLabel().textContent];
      cleanup();

      openWith('');

      expect([oniPosition(), seedLabel().textContent]).toEqual(first);
    });

    it('日が替われば、番号も替わる', () => {
      openWith('', { today: { year: 2026, month: 12, day: 26 } });

      expect(seedLabel()).toHaveTextContent('20261226');
    });

    it('ふつうの日は、ふだんの数の行列で、大行列とは書かない', () => {
      openWith('');

      expect(tonightLabel()).toHaveAttribute('data-scale', 'usual');
      expect(tonightLabel()).not.toHaveTextContent('大行列');
    });

    it('百鬼夜行日は、大行列になる', () => {
      openWith('', { today: NEW_YEAR });

      expect(tonightLabel()).toHaveAttribute('data-scale', 'grand');
      expect(tonightLabel()).toHaveTextContent('2027年1月1日 庚辰の日');
      expect(tonightLabel()).toHaveTextContent('百鬼夜行日 ― 大行列');
      expect(seedLabel()).toHaveTextContent('20270101');
    });

    it('URL の date で、日付を指定できる', () => {
      openWith('?date=2027-01-13');

      expect(tonightLabel()).toHaveAttribute('data-date', '2027-01-13');
      expect(tonightLabel()).toHaveAttribute('data-scale', 'grand');
      expect(seedLabel()).toHaveTextContent('20270113');
    });

    it.each(['?date=2027-02-30', '?date=きょう', '?date='])('%s のように日付として読めないときは、今日の日付にする', (search) => {
      openWith(search);

      expect(tonightLabel()).toHaveAttribute('data-date', '2026-12-25');
    });

    it('導入のあいだも、今夜の日付を出す', () => {
      openWith('', { keepIntro: true, today: NEW_YEAR });

      expect(tonightLabel()).toHaveTextContent('百鬼夜行日 ― 大行列');
    });

    it('「別の盤面」で稽古の盤面に移り、「今夜へ」で今夜の盤面に戻る', () => {
      openWith('', { today: NEW_YEAR });
      expect(screen.queryByRole('button', { name: '今夜へ' })).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: '別の盤面' }));

      // 明日の今夜の盤面（20270102）を先に見せない
      expect(seedLabel()).toHaveTextContent('270102');
      expect(tonightLabel()).toHaveAttribute('data-mode', 'practice');
      expect(tonightLabel()).toHaveAttribute('data-scale', 'usual');

      fireEvent.click(screen.getByRole('button', { name: '別の盤面' }));
      expect(seedLabel()).toHaveTextContent('270103');

      fireEvent.click(screen.getByRole('button', { name: '今夜へ' }));

      expect(seedLabel()).toHaveTextContent('20270101');
      expect(tonightLabel()).toHaveAttribute('data-scale', 'grand');
      expect(screen.getByRole('status')).toHaveTextContent('残り 12 手');
    });
  });

  describe('日替わりの記録', () => {
    // 2026-12-25 の亥の刻: 3手待つと見つかり、襟の守りも尽きる手順を使う
    const playUntilCaught = (): void => {
      Array.from({ length: 30 }).forEach(() => {
        const wait = screen.getByRole('button', { name: 'どっこいしょ' });
        if (!wait.hasAttribute('disabled')) fireEvent.click(wait);
        else screen.queryByRole('button', { name: /の刻へ$|^辻へ出る$/u })?.click();
      });
    };

    it('遊んでいる途中は、まだ残さない', () => {
      openWith('');
      playSequence('↓↓');

      expect(localStorage.getItem(DAILY_KEY)).toBeNull();
      expect(screen.queryByTestId('tonight-score')).not.toBeInTheDocument();
    });

    it('今夜の盤面で夜が終わると、その日の得点を hyakki-akatsuki:v1:daily に残し、画面にも出す', () => {
      openWith('?date=2026-12-25');
      playSequence('↓↓→↑・・→→↑↑・↑');
      goToRatHour();

      act(() => playUntilCaught());

      const score = Number(screen.getByTestId('score').textContent);
      expect(document.querySelector('[data-status]')).toHaveAttribute('data-status', 'caught');
      expect(score).toBeGreaterThanOrEqual(410);
      expect(JSON.parse(localStorage.getItem(DAILY_KEY) ?? '{}')).toEqual({ '2026-12-25': { score, result: 'caught' } });
      expect(screen.getByTestId('tonight-score')).toHaveTextContent(String(score));
    });

    it('見つかった刻からやり直した夜は、得点が上がっても、今夜の記録を書き換えない。亥の刻から始め直せば、また残る', () => {
      openWith('?date=2026-12-25');
      playSequence('・・・');
      const zero = { '2026-12-25': { score: 0, result: 'caught' } };
      const stored = (): unknown => JSON.parse(localStorage.getItem(DAILY_KEY) ?? '{}');
      expect(stored()).toEqual(zero);

      fireEvent.click(screen.getByRole('button', { name: 'この刻からもう一度' }));
      playSequence('↓↓→↑・・→→↑↑・↑');
      goToRatHour();
      act(() => playUntilCaught());
      expect(Number(screen.getByTestId('score').textContent)).toBeGreaterThanOrEqual(410);
      expect(stored()).toEqual(zero);
      expect(screen.getByTestId('tonight-score')).toHaveTextContent('0');

      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));
      fireEvent.keyDown(window, { key: 'Escape' });
      playSequence('↓↓→↑・・→→↑↑・↑');
      goToRatHour();
      act(() => playUntilCaught());
      expect(stored()).toEqual({ '2026-12-25': { score: Number(screen.getByTestId('score').textContent), result: 'caught' } });
    });

    it('開き直しても、今夜の記録が出る。暦にも、その日の得点が出る', () => {
      localStorage.setItem(DAILY_KEY, JSON.stringify({ '2026-12-25': { score: 1230, result: 'survived' } }));

      openWith('');
      fireEvent.click(screen.getByRole('button', { name: '暦' }));

      expect(screen.getByTestId('tonight-score')).toHaveTextContent('1230');
      expect(document.querySelector('[data-day="25"]')).toHaveTextContent('1230');
    });

    it('稽古の盤面の結果は、日替わりの記録に残さない', () => {
      openWith('?seed=20261225');
      playSequence('↓↓→↑・・→→↑↑・↑');
      goToRatHour();

      act(() => playUntilCaught());

      expect(document.querySelector('[data-status]')).toHaveAttribute('data-status', 'caught');
      expect(localStorage.getItem(DAILY_KEY)).toBeNull();
    });

    it('保存してあった値が壊れていたら、捨てて空の記録から始める', () => {
      localStorage.setItem(DAILY_KEY, '{"2026-12-25":"こわれた"}');

      openWith('');

      expect(screen.queryByTestId('tonight-score')).not.toBeInTheDocument();
      expect(localStorage.getItem(DAILY_KEY)).toBeNull();
    });
  });

  describe('途中の夜の保存', () => {
    const CLEAR_BOAR = '↓↓→↑・・→→↑↑・↑';
    const stored = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? 'null');
    const reopen = (search: string, today?: CalendarDate): void => {
      cleanup();
      openWith(search, { today, keepIntro: true });
    };
    const resume = (): boolean => fireEvent.click(screen.getByRole('button', { name: '続きから' }));
    const boardLooks = (): ReadonlyArray<string | null> => [...document.querySelectorAll('[data-x]')].map((cell) => cell.getAttribute('aria-label'));
    const sing = (): boolean => fireEvent.click(screen.getByRole('button', { name: /酔ったふりの歌/u }));
    /** 盤面と、得点・御札・残りの手・今夜増えた扇 */
    const snapshot = (): unknown => [
      boardLooks(),
      ...['score', 'collar', 'song', 'hour'].map((id) => screen.getByTestId(id).textContent),
      screen.getByRole('status').textContent,
    ];

    it('刻の途中で開き直すと、導入の代わりにその刻の場面を出し、「続きから」で同じ盤面に戻る', () => {
      openWith('');
      playSequence(CLEAR_BOAR);
      goToRatHour();
      playSequence('↑');
      sing();
      playSequence('↓→');
      const before = snapshot();

      reopen('');

      expect(screen.getByTestId('scene')).toHaveAttribute('data-scene', 'hour-rat');
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('子の刻。東洞院。残り 11 手');
      expect(screen.queryByRole('button', { name: '辻へ出る' })).not.toBeInTheDocument();
      resume();
      expect(snapshot()).toEqual(before);
      // 大きな墨絵や墨の輪を、もう1度は出さない
      expect(document.querySelector('[data-ink-bloom], [data-song-ring]')).not.toBeInTheDocument();
    });

    it('1手ごとに残すので、開き直しても手を取り消せない。使った襟の守りも戻らない', () => {
      openWith('');
      playSequence('・・');
      expect(screen.getByTestId('collar')).toHaveTextContent('0');

      reopen('');
      resume();

      expect(screen.getByTestId('collar')).toHaveTextContent('0');
      expect(screen.getByRole('status')).toHaveTextContent('残り 10 手');
      playSequence('・');
      expect(document.querySelector('[data-status]')).toHaveAttribute('data-status', 'caught');
      expect(localStorage.getItem(NIGHT_KEY)).toBeNull();
      expect(stored(DAILY_KEY)).toEqual({ '2026-12-25': { score: 0, result: 'caught' } });
      // 終わった夜は続かない。導入から始まる
      reopen('');
      expect(screen.getByTestId('scene')).toHaveAttribute('data-scene', 'intro-byobu');
    });

    it('刻の変わり目で開き直しても、次の刻へ進める', () => {
      openWith('');
      playSequence(CLEAR_BOAR);

      reopen('');
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(/^亥の刻。美福門の前。$/u);
      resume();
      goToRatHour();

      expect(screen.getByTestId('score')).toHaveTextContent('410');
      expect(screen.getByRole('status')).toHaveTextContent('残り 14 手');
    });

    it('何度も開き直しながら遊んでも、通して遊んだときと、記録・暦・自己最高・ログが同じになる', () => {
      const HOURS = [CLEAR_BOAR, '・'];
      const finish = (): void => {
        for (let turn = 0; turn < 14; turn += 1) {
          const wait = screen.getByRole('button', { name: 'どっこいしょ' });
          if (!wait.hasAttribute('disabled')) fireEvent.click(wait);
        }
        expect(document.querySelector('[data-status]')).toHaveAttribute('data-status', 'caught');
      };
      const results = (): unknown => [
        stored(RECORD_KEY),
        stored(DAILY_KEY),
        (stored(PLAY_LOG_KEY) as ReadonlyArray<object>).map((log) => ({ ...log, id: '' })),
      ];
      openWith('');
      playSequence(HOURS[0]);
      goToRatHour();
      playSequence(HOURS[1]);
      finish();
      const whole = results();
      cleanup();
      localStorage.clear();

      openWith('');
      [...HOURS[0]].forEach((symbol) => {
        playSequence(symbol);
        reopen('');
        resume();
      });
      goToRatHour();
      reopen('');
      resume();
      playSequence(HOURS[1]);
      reopen('');
      resume();
      finish();

      expect(results()).toEqual(whole);
    });

    it('見つかった刻からやり直した夜は、開き直しても、暦と最高点に残らないまま', () => {
      openWith('');
      playSequence('・・・');
      fireEvent.click(screen.getByRole('button', { name: 'この刻からもう一度' }));
      playSequence('↓↓→↑');

      reopen('');
      resume();

      expect(screen.getByTestId('retry-note')).toBeInTheDocument();
      expect(screen.getByTestId('score')).toHaveTextContent('100');
      playSequence('・・→→↑↑・↑');
      goToRatHour();
      for (let turn = 0; turn < 14; turn += 1) playSequence('・');
      expect(stored(DAILY_KEY)).toEqual({ '2026-12-25': { score: 0, result: 'caught' } });
      expect(stored(RECORD_KEY)).toMatchObject({ highScore: 0 });
    });

    it('日付が変わったら続けず、その日の今夜の盤面を導入から始める', () => {
      openWith('');
      playSequence('↓↓');

      reopen('', { year: 2026, month: 12, day: 26 });

      expect(screen.getByTestId('scene')).toHaveAttribute('data-scene', 'intro-byobu');
      expect(tonightLabel()).toHaveAttribute('data-date', '2026-12-26');
      leaveIntro();
      expect(screen.getByRole('status')).toHaveTextContent('残り 12 手');
      expect(stored(DAILY_KEY)).toBeNull();
    });

    it('「別の盤面」で移った稽古の盤面も続きから遊べて、日替わりの記録に残らない。「今夜へ」で今夜に戻れる', () => {
      openWith('');
      fireEvent.click(screen.getByRole('button', { name: '別の盤面' }));
      const seed = seedLabel().textContent;
      playSequence('↓');

      reopen('');
      resume();

      expect(seedLabel().textContent).toBe(seed);
      expect(tonightLabel()).toHaveAttribute('data-mode', 'practice');
      expect(screen.getByRole('status')).toHaveTextContent('残り 11 手');
      fireEvent.click(screen.getByRole('button', { name: '今夜へ' }));
      expect(tonightLabel()).toHaveAttribute('data-mode', 'tonight');
      expect(localStorage.getItem(NIGHT_KEY)).toBeNull();
    });

    it('番号を指定してほかの盤面を開いただけでは、今夜の続きを消さない', () => {
      openWith('');
      playSequence('↓↓');

      reopen('?seed=7');
      expect(screen.getByTestId('scene')).toHaveAttribute('data-scene', 'intro-byobu');
      leaveIntro();
      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));
      reopen('');
      resume();

      expect(screen.getByRole('status')).toHaveTextContent('残り 10 手');
    });

    it('「もう一度」で捨てた夜は、続かない', () => {
      openWith('');
      playSequence('↓↓');
      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));

      reopen('');

      expect(screen.getByTestId('scene')).toHaveAttribute('data-scene', 'intro-byobu');
    });

    it.each([
      ['読めない値', '{"date":'],
      ['打てない手の列', JSON.stringify({ date: '2026-12-25', mode: 'tonight', seed: 20261225, playId: 'a-1', seenBefore: [], inputs: 'uuuu', score: 0 })],
    ])('壊れた保存（%s）では、何も言わずに新しい夜を始め、ほかの記録は残す', (_name, raw) => {
      localStorage.setItem(RECORD_KEY, JSON.stringify({ seen: ['kasa'], highScore: 410 }));
      localStorage.setItem(NIGHT_KEY, raw);

      openWith('');

      expect(screen.getByRole('status')).toHaveTextContent('残り 12 手');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(stored(RECORD_KEY)).toEqual({ seen: ['kasa'], highScore: 410 });
    });

    it('main のビルドが書いた保存を開いても、形・最高点・自己最高・暦・ログを失わず、遊んだ分だけが足される', () => {
      Object.entries(SAVED_BY_MAIN).forEach(([key, value]) => localStorage.setItem(key, value));
      const others = Object.keys(SAVED_BY_MAIN).filter((key) => key !== PLAY_LOG_KEY);

      openWith('');
      playSequence('↓↓');
      reopen('');
      resume();

      others.forEach((key) => expect(stored(key)).toEqual(JSON.parse(SAVED_BY_MAIN[key])));
      expect((stored(PLAY_LOG_KEY) as ReadonlyArray<unknown>).slice(0, 2)).toEqual(JSON.parse(SAVED_BY_MAIN[PLAY_LOG_KEY]));
      expect(stored(PLAY_LOG_KEY)).toHaveLength(3);
      expect(screen.getByTestId('tonight-score')).toHaveTextContent('410');
    });
  });

  describe('毎晩の開幕', () => {
    const openingByobu = (): HTMLElement | null => screen.queryByTestId('opening-byobu');

    it('まだ1扇も無い人の導入は、今までどおり', () => {
      openWith('', { keepIntro: true });

      expect(screen.getByTestId('scene-text')).toHaveTextContent(INTRO_SCENES[0].text);
      expect(openingByobu()).not.toBeInTheDocument();
    });

    it('扇がある人には、最初の場面に、これまでの屏風と今夜の当てを添える。次の場面には出さない', () => {
      localStorage.setItem(RECORD_KEY, JSON.stringify({ seen: ['kasa', 'me', 'kitsune'], highScore: 410 }));
      openWith('', { keepIntro: true });

      expect(openingByobu()).toHaveAccessibleName('これまでの屏風 3／12');
      expect(openingByobu()?.querySelectorAll('img')).toHaveLength(3);
      expect(screen.getByTestId('opening-aim')).toHaveTextContent('今夜の当て ― 五番目の扇。子の刻、歌はなくても寄れる');
      expect(screen.getByTestId('scene-text')).toHaveTextContent('正月の屏風に、まだ白いところがあった。');

      fireEvent.click(screen.getByRole('button', { name: '次へ' }));
      expect(openingByobu()).not.toBeInTheDocument();
    });
  });

  it('鬼を見覚えずに10体で終えた夜は、青い鬼の文も絵も出さない（#495 で見つかった夜）', () => {
    openWith('?seed=20270118');
    const routes = ['↑←↓・→・↑・↓←↑→', '↑↓←←↑・→↑↑・←→↓↑', '→→→・←↓←←↓←↑→→→↑↑', '↑・←↓↑♪↓↑↓↑↓↑♪↓↑↓↑♪↓↑↑'];
    routes.forEach((route, hour) => {
      (route.match(/♪?[↑↓←→・]/gu) ?? []).forEach((token) => {
        if (token.startsWith('♪')) fireEvent.click(screen.getByRole('button', { name: /酔ったふりの歌/u }));
        playSequence(token.slice(-1));
      });
      if (hour === routes.length - 1) return;
      fireEvent.click(screen.getByRole('button', { name: /の刻へ$/u }));
      leaveIntro();
    });

    expect(screen.getByRole('list', { name: '見覚えた妖怪' }).querySelectorAll('[data-memorized]')).toHaveLength(10);
    expect(screen.getByTestId('ending')).not.toHaveTextContent(/青/u);
    expect(document.querySelector('[data-art="ending-some"]')).toBeInTheDocument();
    expect(document.querySelector('[data-art="ending-many"]')).not.toBeInTheDocument();
  });

  describe('暦', () => {
    it('「暦」で、今夜の月の暦を開き、もう一度押すと閉じる', () => {
      openWith('', { keepIntro: true, today: NEW_YEAR });
      expect(screen.queryByTestId('koyomi')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: '暦' }));

      expect(screen.getByRole('region', { name: '暦' })).toHaveTextContent('2027年1月');
      expect(screen.getByRole('button', { name: '暦' })).toHaveAttribute('aria-expanded', 'true');

      fireEvent.click(screen.getByRole('button', { name: '暦' }));

      expect(screen.queryByTestId('koyomi')).not.toBeInTheDocument();
    });
  });

  describe('別の盤面', () => {
    it('「別の盤面」で、次の番号の盤面に替わり、最初からになる', () => {
      openWith('?seed=20261225');
      playSequence('↓↓');

      fireEvent.click(screen.getByRole('button', { name: '別の盤面' }));

      expect(seedLabel()).toHaveTextContent('20261226');
      expect(screen.getByRole('status')).toHaveTextContent('残り 12 手');
      expect(screen.getByTestId('score')).toHaveTextContent('0');
    });

    it('「もう一度」では、同じ番号の盤面のまま最初からになる', () => {
      openWith('?seed=20261225');
      playSequence('↓↓');

      fireEvent.click(screen.getByRole('button', { name: 'もう一度' }));

      expect(seedLabel()).toHaveTextContent('20261225');
      expect(oniPosition()).toBe('6,3');
    });
  });

  describe('判定用のログ', () => {
    it('遊んだ盤面の番号を、手番の記録といっしょに残す', () => {
      openWith('?seed=20261225');

      playSequence('↓');

      expect(JSON.parse(localStorage.getItem(PLAY_LOG_KEY) ?? '[]')).toMatchObject([{ seed: 20261225, turns: [{ step: 1 }] }]);
    });

    it('?dev=1 のときだけ、ログの集計を表示する', () => {
      openWith('?seed=20261225&dev=1');

      expect(screen.getByRole('region', { name: '判定用のログ' })).toBeInTheDocument();
    });

    it('ふだんは、ログの集計を表示しない', () => {
      openWith('?seed=20261225');

      expect(screen.queryByRole('region', { name: '判定用のログ' })).not.toBeInTheDocument();
    });
  });

  describe('音', () => {
    const held: { audio?: FakeAudio } = {};
    const audio = (): FakeAudio => {
      if (!held.audio) throw new Error('準備ができていない');
      return held.audio;
    };
    beforeEach(() => {
      held.audio = installFakeAudio();
    });
    afterEach(() => {
      cleanup();
      audio().restore();
    });

    const toggle = (): HTMLElement => screen.getByRole('switch', { name: '音' });
    const setVisibility = (state: DocumentVisibilityState): void => {
      jest.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
      fireEvent(document, new Event('visibilitychange'));
    };

    it('開いただけでは鳴らさず、最初の操作のあと、盤面に入ると刻の音が鳴る', () => {
      openWith('?seed=20261225', { keepIntro: true });
      expect(toggle()).toHaveTextContent('音 入');
      expect(audio().openedCount()).toBe(0);

      fireEvent.click(screen.getByRole('button', { name: '次へ' }));
      expect(audio().openedCount()).toBe(1);
      expect(audio().endlessCount()).toBe(0);
      leaveIntro();

      expect(audio().endlessCount()).toBeGreaterThan(0);
    });

    it('歩くたびに音が鳴り、切ると止まって、次に開いたときも切れている', () => {
      openWith('?seed=20261225');
      const before = audio().startedCount();
      playSequence('↓');
      expect(audio().startedCount()).toBeGreaterThan(before);

      fireEvent.click(toggle());
      expect(toggle()).toHaveAttribute('aria-checked', 'false');
      expect(toggle()).toHaveTextContent('音 切');
      expect(audio().states()).toEqual([]);
      const whenOff = audio().startedCount();
      playSequence('↓');
      expect(audio().startedCount()).toBe(whenOff);

      cleanup();
      openWith('?seed=20261225', { keepIntro: true });
      fireEvent.click(screen.getByRole('button', { name: '続きから' }));
      expect(toggle()).toHaveTextContent('音 切');
      expect(audio().openedCount()).toBe(1);

      // 入れ直すと、その操作から鳴る
      fireEvent.click(toggle());
      expect(audio().states()).toEqual(['running']);
      expect(audio().endlessCount()).toBeGreaterThan(0);
    });

    it('刻を生き延びると環境の音が止まり、次の刻でまた1つだけ鳴る', () => {
      openWith('?seed=20261225');
      playSequence('↓↓→↑・・→→↑↑・↑');
      expect(screen.getByRole('button', { name: '子の刻へ' })).toBeInTheDocument();
      expect(audio().endlessCount()).toBe(0);

      goToRatHour();

      expect(audio().endlessCount()).toBeGreaterThan(0);
      fireEvent.click(screen.getByRole('button', { name: '別の盤面' }));
      const onNextBoard = audio().endlessCount();
      cleanup();
      openWith('?seed=20261226');
      expect(onNextBoard).toBe(audio().endlessCount());
    });

    it('見つかって夜が終わると環境の音が止まり、「この刻からもう一度」で戻る', () => {
      openWith('');
      const playing = audio().endlessCount();
      playSequence('・・・');
      expect(screen.getByTestId('caught-line')).toBeInTheDocument();
      expect(audio().endlessCount()).toBe(0);

      fireEvent.click(screen.getByRole('button', { name: 'この刻からもう一度' }));
      expect(audio().endlessCount()).toBe(playing);
    });

    it('別のタブへ移ると止まり、戻ると鳴る。ページを離れると、何も残らない', () => {
      openWith('?seed=20261225');
      setVisibility('hidden');
      expect(audio().states()).toEqual(['suspended']);
      setVisibility('visible');
      expect(audio().states()).toEqual(['running']);

      cleanup();
      expect(audio().states()).toEqual([]);
      fireEvent.click(document.body);
      expect(audio().openedCount()).toBe(1);
    });

    it('音ができる前の main で書かれた保存から、途中の夜を続けられる。音の入・切は、ほかの保存に触れない', () => {
      // main のビルドで、番号 20261225 の亥の刻を生き延び、子の刻で1手打って、実際に書かれた値（ログは省いた）
      const night =
        '{"date":"2026-12-25","mode":"practice","seed":20261225,"playId":"mycm3lwj-1","seenBefore":[],"inputs":"ddruwwrruuwu>u","score":410}';
      const saved: Readonly<Record<string, string>> = {
        [NIGHT_KEY]: night,
        'hyakki-akatsuki:v1:edokoro': '{"told":0}',
        [RECORD_KEY]: '{"seen":["kasa","me","kitsune"],"highScore":0}',
      };
      Object.entries(saved).forEach(([key, value]) => localStorage.setItem(key, value));

      openWith('?seed=20261225', { keepIntro: true });
      fireEvent.click(toggle());
      fireEvent.click(screen.getByRole('button', { name: '続きから' }));

      expect(screen.getByTestId('score')).toHaveTextContent('410');
      expect(screen.getByRole('status')).toHaveTextContent('残り 13 手');
      expect(localStorage.getItem(SOUND_KEY)).toBe('{"on":false}');
      Object.entries(saved).forEach(([key, value]) => expect(localStorage.getItem(key)).toBe(value));
    });

    it('音が使えない環境でも、最後まで遊べる', () => {
      audio().restore();
      held.audio = installFakeAudio({ canStart: false });
      openWith('?seed=20261225');

      playSequence('↓↓→↑・・→→↑↑・↑');

      expect(screen.getByRole('button', { name: '子の刻へ' })).toBeInTheDocument();
    });
  });
});
