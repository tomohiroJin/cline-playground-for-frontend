/**
 * 初めて出会ったときの手がかりを、1つずつ出すフック
 */
import { useCallback, useRef, useState } from 'react';
import { findDueTip, TipSituation } from '../../domain/config/tips';
import { loadSeenTips, saveSeenTips } from '../../infrastructure/storage/record-storage';

/** 1つの手がかりを見せる時間と、次を出すまでの間（ms） */
export const TIP_MS = 7000;
const TIP_GAP_MS = 1500;

export interface TipNotice {
  text: string;
  /** 消える時刻 */
  until: number;
}

export const useTips = () => {
  const [tip, setTip] = useState<TipNotice | undefined>(undefined);
  const nextAtRef = useRef(0);
  const seenRef = useRef<readonly string[] | undefined>(undefined);

  /** 出せる手がかりがあれば出す。別の知らせ（調査記録）が出ている間は待つ */
  const showDueTip = useCallback((situation: TipSituation, now: number, busyUntil: number) => {
    if (now < nextAtRef.current || now < busyUntil) return;
    const seen = seenRef.current ?? loadSeenTips();
    const due = findDueTip(situation, seen);
    seenRef.current = due ? [...seen, due.id] : seen;
    if (!due) return;
    saveSeenTips(seenRef.current);
    setTip({ text: due.text, until: now + TIP_MS });
    nextAtRef.current = now + TIP_MS + TIP_GAP_MS;
  }, []);

  /** 新しい挑戦を始めるときに、前の表示を消す */
  const resetTips = useCallback(() => {
    setTip(undefined);
    nextAtRef.current = 0;
  }, []);

  return { tip, showDueTip, resetTips };
};
