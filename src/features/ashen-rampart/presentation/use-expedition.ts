/**
 * 灰燼の城壁 - 遠征の組み立て（反復7 段階1・設計書 §3.2）
 *
 * 遠征の状態遷移はドメインとユースケースが持っている（反復6）。ここは
 * それを React の状態に載せ、遠征単位のログ（スキーマ v9）を記録するだけにする。
 *
 * **ログの記録は effect か、イベントハンドラの本体で行う。** 状態更新関数の中で
 * 記録すると StrictMode の二重呼び出しで2件になる（useAshenRampartGame と同じ方針）。
 * 記録済みかどうかは ref の Set で判定する。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CombatState } from '../domain/combat/combat-state';
import {
  chooseAcquisition,
  currentStage,
  declineOffer,
  type ExpeditionState,
  type StageResult,
} from '../domain/expedition/expedition-state';
import { withRouteCleared } from '../domain/expedition/route-record';
import { startExpedition, startStage } from '../application/use-cases/start-expedition';
import { advanceStage } from '../application/use-cases/advance-stage';
import { recordAbandonedExpeditions } from '../application/use-cases/record-abandoned-expeditions';
import { createSeededRandom } from '../infrastructure/random/seeded-random';
import { readRouteRecords, saveRouteCleared } from '../infrastructure/route-records/route-records';
import { LocalStoragePlayLog } from '../infrastructure/play-log/local-storage-play-log';
import {
  CURRENT_ITERATION,
  createExpeditionId,
  type PlayLogPort,
} from '../application/ports/play-log-port';

const TIER3 = 3;

export interface UseExpeditionOptions {
  cards: readonly string[];
  seed: number;
  /** ステージの並びを決めるシード。再戦では前の遠征の値を渡す。省略時は seed と同じ */
  routeSeed?: number;
  playLog?: PlayLogPort;
}

/**
 * 候補0枚の提示を自動で辞退する
 *
 * デッキの札の名前がすべて強化済みになると `buildOffer` は空を返し、遠征は `'offer'` のまま
 * 進めなくなる。辞退ボタンは UI に出さない契約（`declineOffer` の docstring）なので、
 * ここで機械的に辞退する——選べる札が無いのだから、プレイヤーの選択ではない。
 */
export const resolveEmptyOffer = (exp: ExpeditionState): ExpeditionState =>
  exp.phase === 'offer' && exp.offer.length === 0 ? declineOffer(exp) : exp;

/** 敗北した遠征でも、挑んだステージが層3 なら到達とみなす（反復7の判定項目7） */
const reachedTier3 = (exp: ExpeditionState): boolean =>
  exp.outcome === 'cleared' || currentStage(exp)?.tier === TIER3;

/** 勝ち抜いたステージ数。敗北では `stageIndex` が負けたステージを指したまま */
const stagesCleared = (exp: ExpeditionState): number =>
  exp.outcome === 'cleared' ? exp.stages.length : exp.stageIndex;

export const useExpedition = ({ cards, seed, routeSeed, playLog }: UseExpeditionOptions) => {
  const logRef = useRef<PlayLogPort>(playLog ?? new LocalStoragePlayLog());
  const [expeditionId] = useState(() => createExpeditionId());
  const [expedition, setExpedition] = useState<ExpeditionState>(() =>
    startExpedition(cards, seed, createSeededRandom, routeSeed)
  );
  // 遠征を始めた時点の踏破の記録。踏破したら、画面には今回の分を重ねて返す（保存は下の effect）
  const [recordsAtStart] = useState(readRouteRecords);
  const loggedRef = useRef<Set<string>>(new Set());

  /** key ごとに1回だけ記録する（StrictMode の二重実行対策） */
  const recordOnce = useCallback((key: string, record: () => void) => {
    if (loggedRef.current.has(key)) return;
    loggedRef.current.add(key);
    record();
  }, []);

  // 途中でやめた前の遠征を閉じる（反復7 段階2・設計書 §4.0 c）。
  // アンマウント時の記録は StrictMode の二重実行で誤発火するため、次の遠征の開始時に行う。
  // recordOnce で1回に絞り、さらにユースケース側も今回の遠征と記録済みの放棄を除くので、
  // どちらか一方の防御が外れても二重にならない
  useEffect(() => {
    recordOnce('expedition_abandoned_scan', () => {
      recordAbandonedExpeditions(logRef.current, expeditionId);
    });
  }, [recordOnce, expeditionId]);

  useEffect(() => {
    recordOnce('expedition_started', () =>
      logRef.current.record({
        kind: 'expedition_started',
        expeditionId,
        iteration: CURRENT_ITERATION,
        seed: expedition.seed,
        stageIds: expedition.stages.map((s) => s.id),
        stageTempos: expedition.stages.map((s) => s.tempo),
        initialDeckCards: [...expedition.initialDeckCards],
      })
    );
  }, [recordOnce, expeditionId, expedition]);

  useEffect(() => {
    const stage = currentStage(expedition);
    if (expedition.phase !== 'stage' || !stage) return;
    recordOnce(`stage_started:${expedition.stageIndex}`, () =>
      logRef.current.record({
        kind: 'stage_started',
        expeditionId,
        stageIndex: expedition.stageIndex,
        stageId: stage.id,
        tier: stage.tier,
        life: expedition.life,
        deckCards: [...expedition.deckCards],
      })
    );
  }, [recordOnce, expeditionId, expedition]);

  useEffect(() => {
    if (expedition.phase !== 'offer' || expedition.offer.length === 0) return;
    const offerIndex = expedition.stageIndex - 1;
    recordOnce(`card_offered:${offerIndex}`, () =>
      logRef.current.record({
        kind: 'card_offered',
        expeditionId,
        offerIndex,
        offered: [...expedition.offer],
      })
    );
  }, [recordOnce, expeditionId, expedition]);

  useEffect(() => {
    if (expedition.phase !== 'ended' || expedition.outcome === 'running') return;
    const outcome = expedition.outcome;
    recordOnce('expedition_ended', () =>
      logRef.current.record({
        kind: 'expedition_ended',
        expeditionId,
        outcome,
        stagesCleared: stagesCleared(expedition),
        reachedTier3: reachedTier3(expedition),
        acquired: [...expedition.acquired],
        life: expedition.life,
      })
    );
  }, [recordOnce, expeditionId, expedition]);

  // 印に付ける体力は、道のりの表示と同じ「決着した時点の値」（expedition.life は回復の後）
  const clearedLife = expedition.outcome === 'cleared' ? expedition.stageResults.at(-1)?.lifeLeft : undefined;
  useEffect(() => {
    if (clearedLife === undefined) return;
    recordOnce('route_cleared', () => saveRouteCleared(expedition.stages, clearedLife));
  }, [recordOnce, expedition.stages, clearedLife]);
  const routeRecords =
    clearedLife === undefined ? recordsAtStart : withRouteCleared(recordsAtStart, expedition.stages, clearedLife);

  // ステージの初期状態は遠征の状態から決定的に作れる（派生シード）。
  // 'stage' 以外で startStage を呼ぶと契約違反で例外になるため、ここで絞る
  const stageCombat: CombatState | undefined = useMemo(
    () => (expedition.phase === 'stage' ? startStage(expedition, createSeededRandom) : undefined),
    [expedition]
  );

  /**
   * 決着を1つの act（再描画前）で2回呼んでも例外にしない（PR #211 Fix B）
   *
   * 決着ボタンの二重クリック等で `setExpedition` の更新関数が再描画前に
   * 2回積まれると、2回目は既に 'stage' でなくなった状態に対して
   * `advanceStage` の `completeStage` が呼ばれ例外になる。'stage' 以外では
   * 何もせず現在の状態を返すことで、2回目以降を無害化する
   */
  const settleStage = useCallback((result: StageResult) => {
    setExpedition((current) =>
      current.phase === 'stage' ? resolveEmptyOffer(advanceStage(current, result, createSeededRandom)) : current
    );
  }, []);

  const acquire = useCallback(
    (cardId: string) => {
      const offerIndex = expedition.stageIndex - 1;
      // 記録は recordOnce で提示回ごとに1回へ絞る（PR #211 Fix A）。
      // 二重クリック等で acquire が再描画前に2回呼ばれると、閉じ込めた
      // expedition はどちらの呼び出しでも同じ提示回を指すため、記録だけを
      // 見るとログが2件になっていた
      recordOnce(`card_upgraded:${offerIndex}`, () =>
        logRef.current.record({
          kind: 'card_upgraded',
          expeditionId,
          offerIndex,
          cardId,
          offered: [...expedition.offer],
        })
      );
      // 更新関数側でも 'offer' 以外・未提示の cardId を弾く。2回目の呼び出しが
      // 再描画前に積まれると、1回目の chooseAcquisition で phase が
      // 'stage' へ進んだ後の状態に対して2回目が実行され、契約違反で例外になる
      setExpedition((current) =>
        current.phase === 'offer' && current.offer.includes(cardId) ? chooseAcquisition(current, cardId) : current
      );
    },
    [expedition, expeditionId, recordOnce]
  );

  /**
   * 遠征を途中でやめたことを、その場で記録する（Issue #219 候補3）
   *
   * 記録しなくても次の遠征の開始時の走査（recordAbandonedExpeditions）が閉じるが、
   * それは「次の遠征を始めたとき」まで遅れる。ゲームの中のやめるボタンは意図がはっきり
   * しているので、その場で閉じる。走査は記録済みの放棄を除くので二重にならない。
   * 決着した遠征は放棄ではないので何もしない。
   */
  const abandon = useCallback(() => {
    if (expedition.phase === 'ended') return;
    recordOnce('expedition_abandoned', () =>
      logRef.current.record({
        kind: 'expedition_abandoned',
        expeditionId,
        lastStageIndex: expedition.stageIndex,
      })
    );
  }, [expedition, expeditionId, recordOnce]);

  return { expeditionId, expedition, routeRecords, stageCombat, settleStage, acquire, abandon };
};
