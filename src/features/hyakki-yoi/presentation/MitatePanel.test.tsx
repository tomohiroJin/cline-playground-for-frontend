import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ROSTER } from '../domain/roster';
import { MISS_TEXT } from '../domain/texts';
import MitatePanel from './MitatePanel';
import type { GuessOutcome } from './game-reducer';

type Options = {
  readonly closed?: boolean;
  readonly lastGuess?: GuessOutcome;
  readonly onGuess?: (yokaiId: string) => void;
};

const renderPanel = ({ closed = false, lastGuess, onGuess = () => undefined }: Options = {}) =>
  render(<MitatePanel roster={ROSTER} closed={closed} lastGuess={lastGuess} onGuess={onGuess} />);

describe('MitatePanel（見立て）', () => {
  it('名簿の12体の名前を、並び順のとおりに選択肢として並べる', () => {
    renderPanel();

    const names = screen.getAllByRole('option').map((option) => option.textContent);

    expect(names).toEqual(['（選ぶ）', ...ROSTER.map((yokai) => yokai.name)]);
  });

  it('名前を選ぶまでは、見立てられない', () => {
    renderPanel();

    expect(screen.getByRole('button', { name: '見立てる' })).toBeDisabled();
  });

  it('名前を選んで「見立てる」を押すと、選んだ妖怪を知らせる', async () => {
    const onGuess = jest.fn();
    renderPanel({ onGuess });

    await userEvent.selectOptions(screen.getByRole('combobox', { name: '見立て' }), '唐傘');
    await userEvent.click(screen.getByRole('button', { name: '見立てる' }));

    expect(onGuess).toHaveBeenCalledWith('karakasa');
  });

  it('当たったときは「見立てどおり」と伝える', () => {
    renderPanel({ lastGuess: 'hit' });

    expect(screen.getByText('見立てどおり')).toBeInTheDocument();
  });

  it('外したときは、墨の一言で伝える', () => {
    renderPanel({ lastGuess: 'miss' });

    expect(screen.getByText(MISS_TEXT)).toBeInTheDocument();
  });

  it('見立てを締め切ったあとは、選ぶことも見立てることもできない', () => {
    renderPanel({ closed: true });

    expect([screen.getByRole('combobox', { name: '見立て' }), screen.getByRole('button', { name: '見立てる' })].every(
      (control) => control.hasAttribute('disabled'),
    )).toBe(true);
  });
});
