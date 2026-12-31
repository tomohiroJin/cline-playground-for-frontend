import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ROSTER } from '../domain/roster';
import { MISS_TEXT } from '../domain/texts';
import MitatePanel from './MitatePanel';
import type { Seal } from '../domain/seal';
import type { GuessOutcome } from './game-reducer';

type Options = {
  readonly closed?: boolean;
  readonly lastGuess?: GuessOutcome;
  readonly onGuess?: (yokaiId: string) => void;
  readonly forecast?: Seal;
  readonly missed?: boolean;
  readonly remaining?: number;
};

const renderPanel = ({ closed = false, lastGuess, onGuess = () => undefined, forecast = 'kinshu', missed = false, remaining = 0 }: Options = {}) =>
  render(
    <MitatePanel
      roster={ROSTER}
      closed={closed}
      remaining={remaining}
      lastGuess={lastGuess}
      forecast={forecast}
      missed={missed}
      onGuess={onGuess}
    />,
  );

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

  it.each([
    ['kinshu', 'いま当てれば金朱（塗りが50%に届くまで）'],
    ['shu', 'いま当てれば朱（塗りが80%に届くまで）'],
    ['sumi', 'いま当てれば墨（塗りが80%以上）'],
  ] as const)('朱印の目安が %s のときは「%s」と出す', (forecast, text) => {
    renderPanel({ forecast });

    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('外したことのある問題を開き直すと、朱印が墨になることを出す', () => {
    renderPanel({ forecast: 'sumi', missed: true });

    expect(screen.getByText('一度外したので、この絵の朱印は墨になる')).toBeInTheDocument();
  });

  it('外した直後は、墨の一言にまかせて、朱印の目安は出さない', () => {
    renderPanel({ forecast: 'sumi', missed: true, lastGuess: 'miss' });

    expect(screen.queryByText(/一度外したので|いま当てれば/)).not.toBeInTheDocument();
  });

  it('当てたあとは、朱印の目安を出さない', () => {
    renderPanel({ closed: true, lastGuess: 'hit' });

    expect(screen.queryByText(/いま当てれば/)).not.toBeInTheDocument();
  });

  it('見立てを締め切ったあとは、選ぶことも見立てることもできない', () => {
    renderPanel({ closed: true });

    expect([screen.getByRole('combobox', { name: '見立て' }), screen.getByRole('button', { name: '見立てる' })].every(
      (control) => control.hasAttribute('disabled'),
    )).toBe(true);
  });

  it('開くまでは、あと何マスで開くかを出し、選ぶことも見立てることもできない', () => {
    renderPanel({ remaining: 5 });

    expect([
      screen.getByText('あと5マス塗ると、見立てられる').tagName,
      screen.getByRole('combobox', { name: '見立て' }).hasAttribute('disabled'),
      screen.getByRole('button', { name: '見立てる' }).hasAttribute('disabled'),
      screen.queryByText(/いま当てれば/),
    ]).toEqual(['P', true, true, null]);
  });

  it('残りの数は読み上げさせず、開いたら読み上げさせる', () => {
    const { container, unmount } = renderPanel({ remaining: 1 });
    const before = container.querySelector('p')?.getAttribute('aria-live');
    unmount();
    const opened = renderPanel({ remaining: 0 }).container.querySelector('p')?.getAttribute('aria-live');

    expect([before, opened]).toEqual(['off', 'polite']);
  });
});
