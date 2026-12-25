/**
 * 灰燼の城壁 - ランの行動ログ
 *
 * ランの開始から決着までの出来事を、起きた tick に記録する。
 * 決着の集計（run_tally）は use-run-tally が受け持つ。
 */
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { StageMap } from '../domain/board/stage-map';
import type { CombatState } from '../domain/combat/combat-state';
import { CURRENT_ITERATION, type PlayLogPort } from '../application/ports/play-log-port';
import { nextWavePreview } from './wave-preview';

interface UseRunLogOptions {
  logRef: RefObject<PlayLogPort>;
  runId: string;
  runSeed: number;
  cards: readonly string[];
  expeditionId?: string;
  stageIndex?: number;
  state: CombatState;
  map: StageMap;
}

/** 戻り値は、次のランのために「1度だけ記録する」ガードを戻す関数 */
export const useRunLog = ({
  logRef,
  runId,
  runSeed,
  cards,
  expeditionId,
  stageIndex,
  state,
  map,
}: UseRunLogOptions): (() => void) => {
  const loggedRunIdsRef = useRef<Set<string>>(new Set());
  /** 直前に記録した予告の内容。切り替わった tick でだけ記録するためのガード */
  const lastPreviewRef = useRef<string | undefined>(undefined);
  /** 山札が尽きたことを記録済みかどうか。1度だけ記録するためのガード（反復6） */
  const drawPileExhaustedLoggedRef = useRef(false);

  // ラン開始の記録（StrictMode の二重マウントでも1回）
  useEffect(() => {
    if (loggedRunIdsRef.current.has(runId)) return;
    loggedRunIdsRef.current.add(runId);
    logRef.current.record({
      kind: 'run_started',
      runId,
      iteration: CURRENT_ITERATION,
      seed: runSeed,
      deckCards: [...cards],
      ...(expeditionId !== undefined ? { expeditionId, stageIndex } : {}),
    });
  }, [logRef, runId, runSeed, cards, expeditionId, stageIndex]);

  // tick イベントをログへ流す
  useEffect(() => {
    state.events.forEach((event) => {
      if (event.kind === 'draw') {
        logRef.current.record({ kind: 'card_drawn', runId, cardId: event.cardId, tick: state.tick });
      }
      if (event.kind === 'overflow') {
        logRef.current.record({
          kind: 'card_discarded_overflow',
          runId,
          cardId: event.cardId,
          tick: state.tick,
          origin: event.origin,
        });
      }
      if (event.kind === 'played') {
        logRef.current.record({
          kind: 'card_played',
          runId,
          cardId: event.cardId,
          tick: state.tick,
          mana: state.mana,
          x: event.pos?.x,
          y: event.pos?.y,
        });
      }
      if (event.kind === 'ember') {
        logRef.current.record({
          kind: 'reactivated',
          runId,
          tick: state.tick,
          emberIndex: event.emberIndex,
        });
      }
      // 判定項目5（unitsLost）と ライフ内訳（lifeLostToLeak）を、判定者が
      // run_tally の集計値から独立に数え直せるようにする生ログ（最終レビュー指摘1）。
      // 集計値が唯一の情報源だと、間違っていても確かめる手段が無い。
      if (event.kind === 'unit-lost') {
        logRef.current.record({
          kind: 'unit_lost',
          runId,
          cardId: event.cardId,
          tick: state.tick,
          x: event.pos.x,
          y: event.pos.y,
        });
      }
      if (event.kind === 'leak') {
        logRef.current.record({ kind: 'enemy_leaked', runId, tick: state.tick });
      }
      // 手動の捨札は「押した回数」ではなくドメインが成立を認めた回数で残す
      // （最終レビュー指摘3）。run_tally.manualDiscards も同じイベントを数える。
      // handIndex も event.handIndex（ドメインが成立時に名乗った添字）を
      // そのまま使う（反復6・最終レビュー指摘1）。呼び出し時の添字を
      // presentation 側で控えて対応付けると、同一 tick に複数の捨札要求が
      // 来て一部が不成立になった場合にずれる（discardFromHand は添字で
      // 手札を詰めるため、先に成立した捨札が後続の添字を無効化しうる）。
      if (event.kind === 'discarded') {
        logRef.current.record({
          kind: 'card_discarded_manual',
          runId,
          cardId: event.cardId,
          tick: state.tick,
          handIndex: event.handIndex,
        });
      }
    });
  }, [logRef, state.events, state.tick, state.mana, runId]);

  /**
   * 山札が尽きた最初の tick を1度だけ記録する（反復6・設計書 §4.4 / §7.12）
   *
   * 反復5 の申し送り「山札枯渇時の手札の中身とマナ余剰」に記録経路が無かった。
   * 枚数だけでは再生に足りないため、手札とマナ余剰を併せて残す。
   * drawPile.length は0になった後も0のまま保たれるため、ガードは
   * useRef のフラグだけで足りる（毎 tick 記録しない）。
   */
  useEffect(() => {
    if (drawPileExhaustedLoggedRef.current) return;
    if (state.deck.drawPile.length > 0) return;
    drawPileExhaustedLoggedRef.current = true;
    logRef.current.record({
      kind: 'draw_pile_exhausted',
      runId,
      tick: state.tick,
      hand: [...state.deck.hand],
      mana: state.mana,
    });
  }, [logRef, state.deck.drawPile.length, state.deck.hand, state.mana, state.tick, runId]);

  // 次ウェーブ予告の記録（内容が切り替わった tick でだけ記録する。判定項目3
  // 「予告を見た後に配置を変えたか」の起点になるため、毎 tick 記録してはいけない）
  useEffect(() => {
    const preview = nextWavePreview(state, map.laneNames);
    if (lastPreviewRef.current === preview) return;
    lastPreviewRef.current = preview;
    logRef.current.record({
      kind: 'wave_preview_shown',
      runId,
      tick: state.tick,
      content: preview,
    });
  }, [logRef, state, runId, map]);

  // 決着の記録
  useEffect(() => {
    if (state.outcome === 'playing') return;
    logRef.current.record({
      kind: 'run_ended',
      runId,
      outcome: state.outcome,
      tick: state.tick,
      handRemaining: state.deck.hand,
    });
  }, [logRef, state.outcome, state.tick, state.deck.hand, runId]);

  return useCallback(() => {
    lastPreviewRef.current = undefined;
    drawPileExhaustedLoggedRef.current = false;
  }, []);
};
