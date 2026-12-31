import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ENDING_SCENES, OWN_NOTE_AFTER_TEXT } from '../domain/stories';
import type { OwnNoteId } from '../domain/stories';
import EndingScreen from './EndingScreen';

const renderEnding = (ownNote?: OwnNoteId) => {
  const onChooseNote = jest.fn();
  const onClose = jest.fn();
  render(<EndingScreen ownNote={ownNote} onChooseNote={onChooseNote} onClose={onClose} />);
  return { onChooseNote, onClose };
};
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const goToLast = () => {
  press('つづき');
  press('つづき');
};

describe('EndingScreen（結末）', () => {
  it('はじめの場面を縦書きで出し、赤い円を置く', () => {
    renderEnding();

    expect([
      getComputedStyle(screen.getByText(ENDING_SCENES[0]?.text ?? '')).writingMode,
      screen.getByRole('img', { name: '巻末の赤い円' }).tagName,
    ]).toEqual(['vertical-rl', 'DIV']);
  });

  it('赤い円は、はじめの場面にだけ置く', () => {
    renderEnding();
    press('つづき');

    expect(screen.queryByRole('img', { name: '巻末の赤い円' })).toBeNull();
  });

  it('読まずに飛ばせる', () => {
    const { onClose } = renderEnding();

    press('とばす');

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('最後の場面で控えを選ぶと、選んだものを知らせる', () => {
    const { onChooseNote } = renderEnding();
    goToLast();

    press('ひとつだけ、描き足した');

    expect(onChooseNote).toHaveBeenCalledWith('added');
  });

  it('選ぶまでは、後の一行を出さない。選ばなくても閉じられる', () => {
    const { onClose } = renderEnding();
    goToLast();
    const after = screen.queryByText(OWN_NOTE_AFTER_TEXT);

    press('絵巻へ戻る');

    expect([after, onClose.mock.calls.length]).toEqual([null, 1]);
  });

  it('選んであれば、選んだ控えを示し、後の一行を出す。選び直せる', () => {
    const { onChooseNote } = renderEnding('watched');
    goToLast();
    const pressed = screen.getByRole('button', { name: 'まだ、見られている' }).getAttribute('aria-pressed');

    press('見たとおりに写した');

    expect([pressed, screen.getByText(OWN_NOTE_AFTER_TEXT).tagName, onChooseNote.mock.calls]).toEqual(['true', 'P', [['as-seen']]]);
  });
});
