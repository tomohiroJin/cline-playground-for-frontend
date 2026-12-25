/**
 * 灰燼の城壁 - 戦闘中の知らせ
 *
 * tick の出来事は1 tick（100ms）で消えるので、読める長さだけ文言を保つ。
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { getCardDefinition } from '../domain/cards/card-pool';
import type { CombatState } from '../domain/combat/combat-state';
import { decideBattleAnnouncement } from './battle-announcement';
import { lifeLossReason as deriveLifeLossReason } from './life-loss-reason';
import { rejectionText } from './rejection-text';

/** 溢れ通知を表示し続ける tick 数（0.6秒） */
const OVERFLOW_NOTICE_TICKS = 6;

/** 読み上げを保持する tick 数 */
const ANNOUNCE_TICKS = 20;

/** 拒否通知を表示し続ける tick 数（0.6秒） */
const REJECTION_NOTICE_TICKS = 6;

/**
 * ライフが減った理由の表示を保持する tick 数（0.8秒・反復5・設計書 §5.4）
 *
 * 漏れの危険色エフェクト（`isLeaking` の元になる `leak` エフェクト）は
 * `combat-effects.ts` の `EFFECT_LIFETIME.leak` で最大8 tick 持続する。
 * 理由テキストがそれより短いと、危険色がまだ点灯している間に
 * 「なぜ危険なのか」の文言だけ先に消えてしまう。8 tick に揃えることで、
 * 少なくとも危険表示と同じだけの時間は理由も読める状態にする
 * （溢れ単独の通知 `OVERFLOW_NOTICE_TICKS` は6 tickだが、こちらは
 * 漏れとの整合を優先し、溢れ側の理由もこの長さで保持する）。
 */
const LIFE_LOSS_REASON_TICKS = 8;

export const useBattleNotices = (state: CombatState) => {
  const [overflowNotice, setOverflowNotice] = useState<string | undefined>(undefined);
  const noticeUntilRef = useRef(0);
  const [announcement, setAnnouncement] = useState<string | undefined>(undefined);
  const announceUntilRef = useRef(0);
  const [rejectionNotice, setRejectionNotice] = useState<string | undefined>(undefined);
  const rejectionUntilRef = useRef(0);
  const [lifeLossReason, setLifeLossReason] = useState<string | undefined>(undefined);
  const lifeLossReasonUntilRef = useRef(0);
  /** 直前に読み上げたウェーブ番号。切り替わった tick でだけ読み上げるためのガード */
  const lastAnnouncedWaveRef = useRef(0);

  // 拒否理由の通知。同一 tick に複数出た場合は最初の1件だけを出し、
  // 同じ理由が続いた場合は件数を添える（表示欄は1つしかないため）
  useEffect(() => {
    const rejections = state.events.filter(
      (e): e is Extract<typeof e, { kind: 'rejected' }> => e.kind === 'rejected'
    );
    const first = rejections[0];
    if (first) {
      const sameReason = rejections.filter((e) => e.reason === first.reason).length;
      const text = rejectionText(first.reason, state);
      setRejectionNotice(sameReason > 1 ? `${text} ×${sameReason}` : text);
      rejectionUntilRef.current = state.tick + REJECTION_NOTICE_TICKS;
      return;
    }
    if (state.tick >= rejectionUntilRef.current) setRejectionNotice(undefined);
  }, [state]);

  // ライフが減った理由の通知（反復5・設計書 §5.4）。overflowNotice と同じパターンで
  // 複数 tick 保持する。state.events は毎 tick 置き換わり1 tick（100ms）しか残らず、
  // RunStatusBar 側でそのまま描くと人が読む前に消える（実プレイで確認された反証）。
  // 新しい理由が発生したら、古い理由がまだ表示中でも即座に上書きする（保持中かどうかで
  // 分岐せず、毎回 deriveLifeLossReason の結果をそのまま使うため自然にそうなる）。
  // prefers-reduced-motion でも短縮しない: combat-effects.ts の他のエフェクトは
  // 装飾（線・輪の明滅）を減らす目的で reduced motion 時に寿命を統一するが、
  // これは装飾ではなく「なぜライフが減ったか」という情報そのものなので、
  // 短くするとむしろ読み取れる機会を減らしてしまう。
  useEffect(() => {
    const reason = deriveLifeLossReason(state.events);
    if (reason) {
      setLifeLossReason(reason);
      lifeLossReasonUntilRef.current = state.tick + LIFE_LOSS_REASON_TICKS;
      return;
    }
    if (state.tick >= lifeLossReasonUntilRef.current) setLifeLossReason(undefined);
  }, [state]);

  // 支援技術への通知。頻度が低く取り返しがつかない出来事（漏れ・ウェーブ境界）だけを流す。
  // 両方が同じ tick に起きたら漏れを優先する（decideBattleAnnouncement 参照）
  useEffect(() => {
    const decision = decideBattleAnnouncement(state, lastAnnouncedWaveRef.current);
    if (decision) {
      lastAnnouncedWaveRef.current = decision.wave;
      setAnnouncement(decision.text);
      announceUntilRef.current = state.tick + ANNOUNCE_TICKS;
      return;
    }
    if (state.tick >= announceUntilRef.current) setAnnouncement(undefined);
  }, [state]);

  // 手札が溢れて墓地へ落ちた札の知らせ。同じ tick に複数あれば最後の札を出す
  useEffect(() => {
    state.events.forEach((event) => {
      if (event.kind !== 'overflow') return;
      setOverflowNotice(getCardDefinition(event.cardId).name);
      noticeUntilRef.current = state.tick + OVERFLOW_NOTICE_TICKS;
    });
    if (state.tick >= noticeUntilRef.current) setOverflowNotice(undefined);
  }, [state.events, state.tick]);

  /** 次のランのために知らせを消す */
  const resetNotices = useCallback(() => {
    setOverflowNotice(undefined);
    setAnnouncement(undefined);
    announceUntilRef.current = 0;
    setRejectionNotice(undefined);
    rejectionUntilRef.current = 0;
    setLifeLossReason(undefined);
    lifeLossReasonUntilRef.current = 0;
    lastAnnouncedWaveRef.current = 0;
  }, []);

  return { overflowNotice, announcement, rejectionNotice, lifeLossReason, resetNotices };
};
