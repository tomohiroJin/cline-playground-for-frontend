import React, { useEffect } from 'react';
import { JOURNAL } from '../../domain/journal-text';
import {
  DemoTitle, FoundNote, HelpButton, HowToPlayBody, HowToPlayPanel, JournalList, NotePaper, Overlay, UnreadNote,
} from '../styles/game.styles';

const NoteText: React.FC<{ id: number; children?: React.ReactNode }> = ({ id, children }) => (
  <NotePaper>
    <h3>{JOURNAL[id].title}</h3>
    {JOURNAL[id].lines.map(line => <p key={line}>{line}</p>)}
    {children}
  </NotePaper>
);

/** 迷宮で拾った手記。読んでいる間も動ける */
export const FoundNoteCard: React.FC<{ id: number; found: number }> = ({ id, found }) => (
  <FoundNote role="status">
    <NoteText id={id}><small>{`手記 ${found} / ${JOURNAL.length}　タイトルで読み返せます`}</small></NoteText>
  </FoundNote>
);

/** タイトルで読み返す、これまでに見つけた手記 */
export const Journal: React.FC<{ notes: readonly number[]; onClose: () => void }> = ({ notes, onClose }) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <Overlay role="dialog" aria-modal="true" aria-label="手記">
      <HowToPlayPanel>
        <DemoTitle style={{ margin: 0 }}>{`手記 ${notes.length} / ${JOURNAL.length}`}</DemoTitle>
        <HowToPlayBody tabIndex={0}>
          <JournalList>
            {JOURNAL.map((note, id) => notes.includes(id)
              ? <NoteText key={note.title} id={id} />
              : <UnreadNote key={note.title}>まだ見つけていない</UnreadNote>)}
          </JournalList>
        </HowToPlayBody>
        <HelpButton autoFocus onClick={onClose}>閉じる</HelpButton>
      </HowToPlayPanel>
    </Overlay>
  );
};
