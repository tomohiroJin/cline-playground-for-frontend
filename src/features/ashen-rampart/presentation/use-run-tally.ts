/**
 * 灰燼の城壁 - ランの集計
 *
 * tick ごとの出来事を足し込み、決着したら run_tally として1件だけ記録する。
 * run_tally は run_ended の後に並ぶ決まりなので、use-run-log より後に呼ぶ。
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { StageMap } from '../domain/board/stage-map';
import type { CombatState } from '../domain/combat/combat-state';
import { CURRENT_ITERATION, type PlayLogPort } from '../application/ports/play-log-port';
import { accumulateTick, emptyTally, summarize, type RunTally } from './run-summary';

interface UseRunTallyOptions {
  logRef: RefObject<PlayLogPort>;
  runId: string;
  cards: readonly string[];
  state: CombatState;
  map: StageMap;
}

export const useRunTally = ({ logRef, runId, cards, state, map }: UseRunTallyOptions) => {
  const [tally, setTally] = useState<RunTally>(() => emptyTally());
  /**
   * 集計の真値。`run_tally` の書き出しはこの ref を読む
   *
   * `setTally` はスケジュールされるだけで、決着した tick の**同じコミットでは
   * まだ反映されない**。`run_tally` の effect は同じコミット内で走るため、
   * state だけに頼ると「決着を決めた tick」が丸ごと落ちる。勝ったランの
   * 最終 tick には必ず撃破（`defeat`）が含まれる（`isCleared` の成立条件）ため、
   * この取りこぼしは偶発ではなく systematic だった。
   *
   * 累積の真値を ref に持ち、`setTally` は描画用のミラーに徹させることで、
   * ログの数値と集計（run-summary）が必ず一致する。
   */
  const tallyRef = useRef<RunTally>(tally);
  /**
   * `run_tally` の `endTick` に使う tick 値（反復5）
   *
   * `run_tally` の effect は `[state.outcome, runId, cards]` だけを依存配列に
   * 持つ（`state.tick` を入れると毎 tick 発火してしまう）。そのため effect 内で
   * `state.tick` を直接読むと react-hooks/exhaustive-deps に引っかかる。
   * tallyRef と同じ理由・同じ更新タイミングで ref を経由させることで、
   * 依存配列を汚さずに「決着したコミットの tick」を安全に読める。
   */
  const endTickRef = useRef<number>(state.tick);
  // 決着時に run_tally へ載せる集計用 ref（判定項目3）。
  // 手動の捨札は ref ではなく tally（ドメインの discarded イベント）から取る
  const inspectOpensRef = useRef(0);
  const prevStateRef = useRef<CombatState>(state);
  /** run_tally を記録済みの runId。1ランにつき1件だけに抑えるためのガード */
  const talliedRunIdRef = useRef<string | null>(null);

  // 判定用の集計を累積する。events は毎 tick 消えるため tick ごとに足す。
  // accumulateTick は state.events / state.enemies だけを見るため prevState は渡さない
  // （反復3 で配置時に選べたマス数の集計を廃止し、prevState が不要になった）。
  // ただし StrictMode の二重実行を弾くガードとしては prevStateRef を引き続き使う。
  useEffect(() => {
    const prev = prevStateRef.current;
    prevStateRef.current = state;
    if (prev === state) return;
    // ref を先に確定させる。この effect は run_tally の effect より前に定義されて
    // いるため、同じコミット内で必ず先に走る（React は effect を定義順に実行する）。
    // 二重計上は上の prevStateRef のガードが防ぐ。
    tallyRef.current = accumulateTick(tallyRef.current, state, map);
    endTickRef.current = state.tick;
    setTally(tallyRef.current);
  }, [state, map]);

  /**
   * 決着したランの集計をログへ書き出す
   *
   * 画面にしか出ていなかった数値を、コピー1回で判定者へ渡せるようにする。
   * runId ごとに1回だけ記録する（再レンダーで重複しない）。
   * rejectedTarget は表示用ラベル（RunSummaryView.rejectionDetail の
   * label 文字列）と突き合わせず、tally.rejectionCounts.target という
   * 型のついた生の値を直接使う。表示文言を変えただけで判定項目が
   * 静かに 0 になる事故を避けるため。
   *
   * 読むのは state の `tally` ではなく `tallyRef.current`。決着したコミットでは
   * `setTally` がまだ反映されておらず、state 側は1 tick 古いため
   * （tallyRef の宣言のコメントを参照）。
   */
  useEffect(() => {
    if (state.outcome === 'playing') return;
    if (talliedRunIdRef.current === runId) return;
    talliedRunIdRef.current = runId;
    const settled = tallyRef.current;
    const view = summarize(settled, cards);
    logRef.current.record({
      kind: 'run_tally',
      runId,
      iteration: CURRENT_ITERATION,
      unusedCardIds: view.unusedCardIds,
      manualDiscards: view.manualDiscards,
      inspectOpens: inspectOpensRef.current,
      rejectedTarget: settled.rejectionCounts.target,
      laneAllocation: view.laneAllocation,
      placedOnPath: view.placedOnPath,
      placedOffPath: view.placedOffPath,
      unitsLost: view.unitsLost,
      ravenDefeatAverage: view.ravenDefeatAverage,
      ravenDefeatCount: view.ravenDefeatCount,
      costHistogram: view.costHistogram,
      overflowCount: view.overflowCount,
      lifeLostToOverflow: view.lifeLostToOverflow,
      lifeLostToLeak: view.lifeLostToLeak,
      lastPlayTick: view.lastPlayTick,
      // endTick は RunTally に持たず、決着した tick から直接入れる。
      // endTickRef は tallyRef と同じコミットで更新されるため、settled と
      // 必ず同じ tick を指す（endTickRef 宣言のコメントを参照）。
      endTick: endTickRef.current,
      drawPileExhaustedTick: view.drawPileExhaustedTick,
      manaIncomeTotal: settled.manaIncomeTotal,
      lastPlayMana: settled.lastPlayMana,
    });
  }, [logRef, state.outcome, runId, cards]);

  /** 設置物の能力表示を開いた回数を1つ増やす */
  const countInspectOpen = useCallback(() => {
    inspectOpensRef.current += 1;
  }, []);

  /** 次のランのために集計を空へ戻す。次のランの開始状態は「足し込み済み」として扱う */
  const resetTally = useCallback((nextState: CombatState) => {
    tallyRef.current = emptyTally();
    setTally(tallyRef.current);
    inspectOpensRef.current = 0;
    prevStateRef.current = nextState;
  }, []);

  return { tally, countInspectOpen, resetTally };
};
