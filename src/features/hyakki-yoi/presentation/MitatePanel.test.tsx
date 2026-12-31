import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ROSTER } from '../domain/roster';
import { MISS_TEXT, RECOPY_MISS_TEXT } from '../domain/texts';
import MitatePanel from './MitatePanel';

const CANDIDATES = ['katawaguruma', 'onibi', 'karakasa'].flatMap((id) => ROSTER.filter((yokai) => yokai.id === id));

const renderPanel = (props: Partial<React.ComponentProps<typeof MitatePanel>> = {}) =>
  render(
    <MitatePanel
      candidates={CANDIDATES}
      hitId={undefined}
      missedIds={[]}
      remaining={0}
      lastGuess={undefined}
      forecast="kinshu"
      missed={false}
      onGuess={() => undefined}
      {...props}
    />,
  );

/** 札を「結果:押せるか」で並べたもの */
const readCards = () =>
  screen.getAllByRole('button').map((card) => `${card.getAttribute('data-outcome') ?? '-'}:${card.hasAttribute('disabled') ? '×' : '○'}`);

describe('MitatePanel（見立て）', () => {
  it('候補の3体の札を、渡した順に並べる', () => {
    renderPanel();

    expect(screen.getAllByRole('button').map((card) => card.textContent)).toEqual(['片輪車', '鬼火', '唐傘']);
  });

  it('札を押すと、その場で見立てる', () => {
    const onGuess = jest.fn();
    renderPanel({ onGuess });

    fireEvent.click(screen.getByRole('button', { name: '唐傘' }));

    expect(onGuess.mock.calls).toEqual([['karakasa']]);
  });

  it('外した札は選べなくなり、墨が付く。残りの札は選べる', () => {
    const { container } = renderPanel({ missedIds: ['onibi'], missed: true, lastGuess: 'miss' });

    expect([readCards(), container.querySelectorAll('[data-mark-of="miss"]').length]).toEqual([['-:○', 'miss:×', '-:○'], 1]);
  });

  it('当てた札には朱印が付き、どの札も選べなくなる', () => {
    const { container } = renderPanel({ hitId: 'karakasa', lastGuess: 'hit' });

    expect([readCards(), container.querySelectorAll('[data-mark-of="hit"]').length]).toEqual([['-:×', '-:×', 'hit:×'], 1]);
  });

  it('当たったときは「見立てどおり」と伝える', () => {
    renderPanel({ hitId: 'karakasa', lastGuess: 'hit' });

    expect(screen.getByText('見立てどおり')).toBeInTheDocument();
  });

  it('外したときは、墨の一言で伝える', () => {
    renderPanel({ lastGuess: 'miss' });

    expect(screen.getByText(MISS_TEXT)).toBeInTheDocument();
  });

  it('写し直しで外したときは、前の朱印が残ることを伝える', () => {
    renderPanel({ lastGuess: 'miss', missed: true, keptSeal: 'shu' });
    const missedText = screen.getByText(RECOPY_MISS_TEXT).tagName;
    renderPanel({ missed: true, keptSeal: 'shu' });

    expect([missedText, screen.getByText('一度外したので、朱印は前の朱のまま').tagName]).toEqual(['P', 'P']);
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
    renderPanel({ hitId: 'karakasa', lastGuess: 'hit' });

    expect(screen.queryByText(/いま当てれば/)).not.toBeInTheDocument();
  });

  it('開くまでは、札の名前を見せたまま選べなくし、あと何マスで開くかを出す', () => {
    renderPanel({ remaining: 5 });

    expect([screen.getByText('あと5マス塗ると、見立てられる').tagName, readCards(), screen.queryByText(/いま当てれば/)]).toEqual([
      'P',
      ['-:×', '-:×', '-:×'],
      null,
    ]);
  });

  it('残りの数は読み上げさせず、開いたら読み上げさせる', () => {
    const { container, unmount } = renderPanel({ remaining: 1 });
    const before = container.querySelector('p')?.getAttribute('aria-live');
    unmount();
    const opened = renderPanel({ remaining: 0 }).container.querySelector('p')?.getAttribute('aria-live');

    expect([before, opened]).toEqual(['off', 'polite']);
  });
});
