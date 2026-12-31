import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ResultScreen from './ResultScreen';
import { DEFEAT_CAUSES, STAGE_ADVICE } from '../defeat-info';
import type { DamageCause } from '../../domain/types';
import { buildUiState } from '../../test-factories';

const show = (options: { isCleared?: boolean; isPractice?: boolean; cause?: DamageCause } = {}) => {
  const { isCleared = false, isPractice = false, cause = 'vent' } = options;
  const handlers = { onPractice: jest.fn(), onRetry: jest.fn(), onBackToTitle: jest.fn() };
  render(
    <ResultScreen
      isCleared={isCleared}
      uiState={buildUiState({ stage: 3, isPractice })}
      livesLost={3}
      playTime={1000}
      newAchievements={[]}
      cause={cause}
      {...handlers}
    />
  );
  return handlers;
};
const practiceButton = () => screen.queryByRole('button', { name: 'この面からもう1回（練習）' });

describe('失敗の画面', () => {
  test.each(Object.entries(DEFEAT_CAUSES) as [DamageCause, string][])('当たったもの（%s）を1つと、その面の助言を出すこと', (cause, text) => {
    show({ cause });
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(Object.values(DEFEAT_CAUSES).filter(other => screen.queryByText(other))).toHaveLength(1);
    expect(screen.getByText(STAGE_ADVICE[3])).toBeInTheDocument();
  });

  test('最初に選ばれているボタンで、落ちた面を練習できること', () => {
    const { onPractice, onRetry } = show();
    expect(practiceButton()).toHaveFocus();
    fireEvent.click(practiceButton() as HTMLElement);
    expect(onPractice).toHaveBeenCalledTimes(1);
    expect(onRetry).not.toHaveBeenCalled();
  });

  test('数値の並びは、ボタンより下にあること', () => {
    show();
    const position = (practiceButton() as HTMLElement).compareDocumentPosition(screen.getByText(/SCORE:/, { selector: 'div' }));
    expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('クリアの画面', () => {
  test('当たったものと練習のボタンを出さないこと', () => {
    show({ isCleared: true });
    expect(practiceButton()).toBeNull();
    expect(screen.queryByText(DEFEAT_CAUSES.vent)).toBeNull();
    expect(screen.getByText(/RANK:/)).toBeInTheDocument();
  });
});

describe('練習の結果', () => {
  test.each([true, false])('ランクの代わりに、記録に残らないことを出すこと（クリア: %s）', isCleared => {
    show({ isCleared, isPractice: true });
    expect(screen.queryByText(/RANK:/)).toBeNull();
    expect(screen.getByText('練習の結果は、ランク・最高得点・実績に残りません')).toBeInTheDocument();
  });
});
