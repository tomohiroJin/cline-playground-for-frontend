// 自由対戦のカード選択（1周するごとに1枚選ぶ）

import { applyDraftResults, moveCursor, startDraft, updateDraftTimer } from '../../application/draft-processor';
import { createDraftSituation } from '../../domain/card/card-evaluation';
import { cpuSelectCard, drawCards, selectCard } from '../../domain/card/deck';
import { soundEngine } from '../../infrastructure/audio/sound-engine';
import { clearDraftKeys, mapDraftInput } from '../../infrastructure/input/draft-keys';
import { CANVAS } from '../../infrastructure/renderer/constants';
import { findDraftCardAt, selectDraftLayout } from '../../infrastructure/renderer/draft-layout';
import type { DraftTrigger, RaceControls, RaceSession } from './race-session';

/** 決めてからレースへ戻るまでの時間（ms） */
const CONFIRM_DELAY = 500;

const lapKey = ({ playerIndex, lap }: DraftTrigger) => `${playerIndex}-${lap}`;

/** この周のカードをもう選んだか */
export const hasDrafted = (session: RaceSession, trigger: DraftTrigger): boolean =>
  session.draftedLaps.has(lapKey(trigger));

/** 選んだカードの効果を車に付け、次の周の計測を始める */
const applyCards = (session: RaceSession, playerIndex: number): void => {
  session.players = applyDraftResults(session.players, session.decks, playerIndex);
  session.players = session.players.map((p, i) => i === playerIndex ? { ...p, lapStart: session.raceNow() } : p);
};

/** カードを配って選択の画面へ移る */
const beginDraft = (session: RaceSession, controls: RaceControls, trigger: DraftTrigger): void => {
  session.draftedLaps.add(lapKey(trigger));
  session.decks = session.decks.map((d, i) => i === trigger.playerIndex ? drawCards(Math.random, d, 3) : d);
  session.draft = startDraft(trigger.lap, trigger.playerIndex, session.gameNow());
  soundEngine.stopEngine();
  session.engineOn = false;
  controls.setPhase('draft');
};

/** CPU のカード選択（画面を出さずに済ませ、選んだカードだけ知らせる） */
const runCpuDraft = (session: RaceSession, lap: number): void => {
  const { decks, players, course } = session;
  session.draftedLaps.add(lapKey({ playerIndex: 1, lap }));
  decks[1] = drawCards(Math.random, decks[1], 3);
  decks[1] = cpuSelectCard(
    Math.random, decks[1], session.cpuSkill, createDraftSituation(players[1], players[0], course.points),
  );
  const selectedCard = decks[1].history[decks[1].history.length - 1];
  if (selectedCard) {
    session.cpuCardNotification = { cardName: selectedCard.name, cardIcon: selectedCard.icon, startTime: Date.now() };
  }
  applyCards(session, 1);
};

/** 選んでいるカードに決め、少し見せてからレースか次の人の番へ進む */
const confirmDraft = (session: RaceSession, controls: RaceControls): void => {
  const { draft, decks } = session;
  if (draft.confirmed) return;
  const pi = draft.triggerPlayer;
  const hand = decks[pi].hand;
  if (hand.length === 0) return;

  const selectedCard = hand[draft.selectedIndex] || hand[0];
  decks[pi] = selectCard(Math.random, decks[pi], selectedCard.id);
  draft.confirmed = true;

  setTimeout(() => {
    applyCards(session, pi);
    session.draft.active = false;
    session.draft.pendingResume = false;

    const next = session.pendingDrafts.shift();
    if (next) beginDraft(session, controls, next);
    else controls.setPhase('race');
  }, CONFIRM_DELAY);
};

/** 選んでいる間の1フレーム（残り時間とキー操作） */
export const updateDraft = (session: RaceSession, controls: RaceControls): void => {
  session.draft = updateDraftTimer(session.draft, session.gameNow());
  const { draft, mode } = session;

  if (draft.timer <= 0 && !draft.confirmed) {
    confirmDraft(session, controls);
    return;
  }

  const pi = draft.currentPlayer;
  const hand = session.decks[pi].hand;
  if (draft.confirmed || hand.length === 0) return;

  const keys = controls.keys.current;
  const input = mapDraftInput(keys, pi, mode);
  if (input.left) {
    draft.selectedIndex = moveCursor(draft.selectedIndex, 'left', hand.length);
    clearDraftKeys(keys, pi, mode, 'left');
  }
  if (input.right) {
    draft.selectedIndex = moveCursor(draft.selectedIndex, 'right', hand.length);
    clearDraftKeys(keys, pi, mode, 'right');
  }
  if (input.confirm) {
    confirmDraft(session, controls);
    clearDraftKeys(keys, pi, mode, 'confirm');
  }
};

/** タップしたカードに決める */
export const tapDraftCard = (
  session: RaceSession, controls: RaceControls, canvas: HTMLCanvasElement, e: PointerEvent,
): void => {
  const { draft } = session;
  if (controls.paused.current || controls.phase.current !== 'draft' || !draft.active || draft.confirmed) return;
  const rect = canvas.getBoundingClientRect();
  const index = findDraftCardAt(
    selectDraftLayout(rect.width),
    (e.clientX - rect.left) * CANVAS.WIDTH / rect.width,
    (e.clientY - rect.top) * CANVAS.HEIGHT / rect.height,
    session.decks[draft.currentPlayer].hand.length,
  );
  if (index < 0) return;
  draft.selectedIndex = index;
  confirmDraft(session, controls);
};

/** 1周した人のカード選択を始める。CPU はその場で済ませ、人は順番に選ぶ */
export const startDrafts = (
  session: RaceSession, controls: RaceControls, triggers: readonly DraftTrigger[],
): void => {
  if (triggers.length === 0) return;
  for (const trigger of triggers) {
    if (session.players[trigger.playerIndex].isCpu) runCpuDraft(session, trigger.lap);
    else session.pendingDrafts.push(trigger);
  }
  const next = session.pendingDrafts.shift();
  if (next) beginDraft(session, controls, next);
};
