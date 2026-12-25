/**
 * ページ全体の動きが変わらないことのテスト
 *
 * 乱数の種と時刻を固定して各モードを通しで遊び、操作のたびに
 * 画面の文字・鳴った音・保存データを記録する。
 * 画面の文字は長いので、始まりの部分と全体をまとめた値（digest）だけを残す。
 */
import React from 'react';
import { createHash } from 'crypto';
import { act, fireEvent, render, screen } from '@testing-library/react';
import AgileQuizSugorokuPage from '../presentation/AgileQuizSugorokuPage';
import { QUESTIONS } from '../domain/quiz/questions';
import { createSeededRandom } from '../../../tests/seeded-random';

const mockSounds: string[] = [];
jest.mock('tone', () => ({
  Synth: jest.fn(() => ({ toDestination: jest.fn().mockReturnThis(), triggerAttackRelease: jest.fn() })),
  PolySynth: jest.fn(() => ({ toDestination: jest.fn().mockReturnThis(), triggerAttackRelease: jest.fn() })),
  start: jest.fn(),
  now: jest.fn(() => 0),
}));
jest.mock('../infrastructure/audio/audio-actions', () => ({
  createDefaultAudioActions: () => new Proxy({}, { get: (_, name) => () => { mockSounds.push(String(name)); } }),
}));

const digest = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);
const pageText = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');
/** 時間を進める。残り秒数の表示や時間切れが1秒ごとに画面へ反映されるよう、1秒ずつ区切る */
const advance = (ms: number) => {
  for (let rest = ms; rest > 0; rest -= 1000) act(() => { jest.advanceTimersByTime(Math.min(rest, 1000)); });
};

/** 遊び始める時刻。画面の日付が変わらないよう、動かす環境の時刻で9時にそろえる */
const START = new Date(2025, 0, 6, 9, 0, 0);
/** 記録を取った環境（日本時間）での START */
const RECORDED_START_MS = Date.UTC(2025, 0, 6, 0, 0, 0);
/** 保存された時刻（ミリ秒）を記録と同じ環境の値に読み替え、時差で記録が変わらないようにする */
const withRecordedTime = (text: string) =>
  text.replace(/\b\d{13}\b/g, ms => String(Number(ms) - START.getTime() + RECORDED_START_MS));

let log: string[];

/** 操作の後の画面・音・保存データを1行で残す */
const note = (action: string) => {
  const text = pageText();
  const storage = Object.keys(localStorage).sort().map(key => `${key}=${localStorage.getItem(key)}`).join('\n');
  log.push(`${action} → ${[...text].slice(0, 40).join('')} | 画面 ${digest(text)} | 音 ${mockSounds.splice(0).join(',') || 'なし'} | 保存 ${digest(withRecordedTime(storage))}`);
};
const findButton = (label: string | RegExp) =>
  [...document.querySelectorAll('button')].find(b => {
    const text = b.textContent ?? '';
    return typeof label === 'string' ? text.includes(label) : label.test(text);
  });
const click = (label: string | RegExp, wait = 1000) => {
  const button = findButton(label);
  if (!button) throw new Error(`「${label}」のボタンが無い: ${pageText().slice(0, 200)}`);
  fireEvent.click(button);
  advance(wait);
  note(`押す ${label}`);
};
const press = (key: string, wait = 1000) => {
  fireEvent.keyDown(window, { key });
  advance(wait);
  note(`キー ${key}`);
};

/** 出ている問題の、正解（または不正解）の選択肢のキー */
const answerKey = (correct: boolean) => {
  // 選択肢のボタンは「A」などの1文字の後に本文が続く
  const labels = [...document.querySelectorAll('button')].map(b => (b.textContent ?? '').slice(1));
  // 問題文が同じで選択肢の違う問題があるので、両方が合うものを探す
  const quiz = Object.values(QUESTIONS).flat().find(q =>
    pageText().includes(q.question.replace(/\s+/g, ' ')) && q.options.every(option => labels.includes(option)));
  if (!quiz) throw new Error(`問題が見つからない: ${pageText().slice(0, 200)}`);
  const shown = labels.filter(label => quiz.options.includes(label));
  return String(shown.findIndex(label => (label === quiz.options[quiz.answer]) === correct) + 1);
};

type Answer = '正' | '誤' | '切';

/** 1問ずつ答えて次へ進む（正: 正解、誤: 不正解、切: 時間切れまで待つ） */
const playQuestions = (answers: string) => {
  for (const answer of answers as Iterable<Answer>) {
    if (answer === '切') {
      advance(21000);
      note('時間切れ');
    } else {
      press(answerKey(answer === '正'), 2300);
    }
    press('Enter');
  }
};

describe('ページ全体の動きの記録', () => {
  beforeEach(() => {
    localStorage.clear();
    log = [];
    mockSounds.length = 0;
    jest.useFakeTimers({ now: START });
    jest.spyOn(Math, 'random').mockImplementation(createSeededRandom(20251225));
    jest.spyOn(window, 'scrollTo').mockImplementation(() => { mockSounds.push('(先頭へ戻る)'); });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('通常モードを、途中で保存して再開し、結果とその後の復習まで遊ぶ', () => {
    const { unmount } = render(<AgileQuizSugorokuPage />);
    note('開く');
    click(/^3$/);
    click('Sprint Start');
    fireEvent.click(screen.getByRole('region', { name: 'ストーリー' }));
    note('ストーリーを1行進める');
    click('スキップ');
    click('Begin Sprint 1');
    playQuestions('正正正正正誤切');

    click('保存して中断', 3000);
    click('続きから');
    click('Begin Sprint 2');
    playQuestions('誤切誤正正正正');
    click('Sprint 3');
    if (findButton('スキップ')) click('スキップ');
    click('Begin Sprint 3');
    playQuestions('正正正正正正正');

    // 1つ目のエンディングは最後まで読み、残りは飛ばす
    click('Release v1.0.0');
    const firstEnding = pageText();
    for (let i = 0; i < 30 && findButton('スキップ'); i++) {
      fireEvent.click(screen.getByRole('region', { name: 'ストーリー' }));
      advance(100);
      note('エンディングを進める');
    }
    expect(pageText()).not.toBe(firstEnding);
    advance(10000);
    note('結果の演出を待つ');
    click('Play Again');

    click('履歴');
    click('戻る');
    click('実績');
    click('戻る');

    click('復習');
    click('誤答から復習');
    for (let i = 0; i < 3; i++) {
      click(/^A/);
      click('Next');
    }
    click(/^B/);
    click('終了');
    click('もう一度');
    click(/^A/);
    click('終了');
    click('タイトルに戻る');
    unmount();
    note('閉じる');
    expect(log).toMatchSnapshot();
  });

  it('1スプリントで始め、エンディングを飛ばして結果を見る', () => {
    render(<AgileQuizSugorokuPage />);
    click(/^1$/);
    click('Hard');
    press('Enter');
    click('スキップ');
    click('Begin Sprint 1');
    playQuestions('誤切誤正誤切誤');
    click('Release v1.0.0');
    click('スキップ', 10000);
    press('Enter');
    expect(log).toMatchSnapshot();
  });

  it('チャレンジモードを、間違いと時間切れで終わらせる', () => {
    render(<AgileQuizSugorokuPage />);
    click('Challenge');
    playQuestions('正正正正正誤');
    click('もう一度挑戦');
    playQuestions('正切');
    click('タイトルに戻る');
    expect(log).toMatchSnapshot();
  });

  it('勉強会モードで学び、もう一度を選ぶ。ほかの画面も開いて戻る', () => {
    render(<AgileQuizSugorokuPage />);
    click('勉強会モード');
    click('スクラム');
    click('学習開始');
    for (const label of [/^A/, /^B/, /^C/]) {
      click(label);
      click('Next');
    }
    click(/^D/);
    click('終了');
    click('もう一度');
    click(/^A/);
    click('終了');
    click('タイトルに戻る');
    click('遊び方');
    click('タイトルに戻る');
    click('Daily Quiz');
    for (let i = 0; i < 5; i++) {
      click(/^1\./);
      click(/次の問題へ|結果を見る/);
    }
    click('タイトルに戻る');
    click('復習');
    click('タイトルへ戻る');
    expect(log).toMatchSnapshot();
  });
});
