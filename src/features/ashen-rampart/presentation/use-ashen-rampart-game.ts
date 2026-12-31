/**
 * 灰燼の城壁 - ゲームループ
 *
 * 時間を進めるのは setInterval だけで、ロジックは一切持たない（設計書 §8.2）。
 * 一時停止はループ制御であり、ドメインの状態ではない（§8.6）。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CellPos, StageMap } from '../domain/board/stage-map';
import { PLAINS_MAP } from '../domain/board/stage-map';
import { getCardDefinition } from '../domain/cards/card-pool';
import { placementKindOf } from '../domain/cards/card-definition';
import type { CombatState } from '../domain/combat/combat-state';
import { countDefeatedEnemies } from '../domain/combat/defeated-count';
import { stepTick } from '../domain/combat/step-tick';
import type { PlayerAction } from '../domain/combat/player-actions';
import { enemyReachCells } from '../domain/combat/enemy-reach';
import { placementViewOf } from './placement-view';
import { isPlateInEnemyReach } from './enemy-reach-chip';
import { advanceEffects, type Effect } from './combat-effects';
import { summarize } from './run-summary';
import { startRunWithDeck, createSeed } from '../application/use-cases/start-run';
import { SeededRandom } from '../infrastructure/random/seeded-random';
import { LocalStoragePlayLog } from '../infrastructure/play-log/local-storage-play-log';
import { createRunId, type PlayLogPort } from '../application/ports/play-log-port';
import { enemyIdAtCell } from './enemy-at-cell';
import { useBattleNotices } from './use-battle-notices';
import { useInspection } from './use-inspection';
import { useRunLog } from './use-run-log';
import { useRunTally } from './use-run-tally';

export const TICK_INTERVAL_MS = 100;

export interface UseAshenRampartGameOptions {
  /** 使用するデッキ。構築 UI から渡す */
  cards: readonly string[];
  /** 固定シード。省略すると毎ラン新しいシードになる */
  seed?: number;
  playLog?: PlayLogPort;
  /** 盤面。省略時は PLAINS_MAP（既存テストの互換） */
  map?: StageMap;
  /** ステージの初期状態（持ち越しライフ込み）。省略時は cards と seed から作る */
  initialState?: CombatState;
  /** 遠征のどのステージか。run_started に載せる */
  expeditionId?: string;
  stageIndex?: number;
  /**
   * 始める前の「地図と初手を見る時間」か（Issue #460）。
   * true の間は時間を進めず、置く・捨てるも受け付けない。札を選んで説明を読むことだけできる
   */
  isWaitingToStart?: boolean;
}

export const useAshenRampartGame = ({
  cards,
  seed,
  playLog,
  map = PLAINS_MAP,
  initialState,
  expeditionId,
  stageIndex,
  isWaitingToStart = false,
}: UseAshenRampartGameOptions) => {
  const logRef = useRef<PlayLogPort>(playLog ?? new LocalStoragePlayLog());
  const [runId, setRunId] = useState(() => createRunId());
  // runSeed は初回レンダー内で解決した値を使う。同じレンダーの中で先に確定させることで、
  // 直後の state 初期化（startRunWithDeck）に同じシードを渡せる（seed ?? createSeed() の二重呼び出しを避ける）。
  // 遠征ではステージの初期状態（持ち越しライフ・獲得札の挿入済み山札）を外から受け取る。
  // 省略時は従来どおり cards と seed から単発ランを作る
  const [runSeed, setRunSeed] = useState<number>(() => seed ?? createSeed());
  const [state, setState] = useState<CombatState>(
    () => initialState ?? startRunWithDeck(cards, new SeededRandom(runSeed))
  );
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  /** 時間が止まっていて、盤面と手札を操作できない */
  const isHeld = isPaused || isWaitingToStart;
  const [effects, setEffects] = useState<readonly Effect[]>([]);
  // レンダーごとに matchMedia を読まないよう、初期化関数で1度だけ解決する
  const [prefersReducedMotion] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const pendingRef = useRef<PlayerAction[]>([]);

  // ログの並びは effect の順番で決まる。use-run-tally は use-run-log の後に呼ぶ
  const resetRunLog = useRunLog({ logRef, runId, runSeed, cards, expeditionId, stageIndex, state, map });
  const { tally, countInspectOpen, resetTally } = useRunTally({ logRef, runId, cards, state, map });
  const { resetNotices, ...notices } = useBattleNotices(state);
  const { toggleInspect, toggleEnemyInspect, closeInspection, ...inspection } = useInspection({
    logRef,
    runId,
    state,
    map,
    isPaused,
    selectedIndex,
    onPlateInspected: countInspectOpen,
  });

  // ゲームループ。一時停止中と決着後は進めない
  useEffect(() => {
    if (isHeld || state.outcome !== 'playing') return undefined;
    const timer = setInterval(() => {
      // StrictMode は useState の関数型 updater を二重に呼び出すことがあるため、
      // ref の読み取り・クリアは updater の外（副作用なし）で行う（togglePause と同じ対策）
      const actions = pendingRef.current;
      pendingRef.current = [];
      setState((current) => stepTick(current, actions, map));
    }, TICK_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isHeld, state.outcome, map]);

  // tick イベントを寿命付きエフェクトへ変換する。
  // events は毎 tick 置き換わるため、この tick のうちに座標へ解決する
  useEffect(() => {
    setEffects((current) =>
      advanceEffects(current, state, map, { reducedMotion: prefersReducedMotion })
    );
  }, [state, prefersReducedMotion, map]);

  // 敵の射程が届く経路外セル（反復7 段階2・§4.3 #5）。台本と地図だけから静的に求まるので
  // ステージの間は一度だけ計算する
  const reachCells = useMemo(() => enemyReachCells(map, state.waves), [map, state.waves]);
  const placementView = placementViewOf({ state, map, selectedIndex, isPaused: isHeld, reachCells });

  const selectCard = useCallback(
    (handIndex: number) => {
      if (isPaused) return;
      const cardId = state.deck.hand[handIndex];
      if (cardId === undefined) return;
      const card = getCardDefinition(cardId);
      // カードを選んだのに前の能力表示が残っていると誤読するため閉じる
      closeInspection();
      if (placementKindOf(card) === 'none' && !isWaitingToStart) {
        pendingRef.current.push({ kind: 'play-card', handIndex });
        setSelectedIndex(null);
        return;
      }
      setSelectedIndex((current) => (current === handIndex ? null : handIndex));
    },
    [isPaused, isWaitingToStart, state.deck.hand, closeInspection]
  );

  const clickCell = useCallback(
    (pos: CellPos) => {
      if (isHeld || selectedIndex === null) return;
      pendingRef.current.push({ kind: 'play-card', handIndex: selectedIndex, pos });
      setSelectedIndex(null);
    },
    [isHeld, selectedIndex]
  );

  const reactivate = useCallback(
    (emberIndex: number) => {
      if (isHeld) return;
      pendingRef.current.push({ kind: 'reactivate', emberIndex });
    },
    [isHeld]
  );

  /**
   * 手札から1枚捨てる（UI から到達する唯一の入口）
   *
   * 一時停止中・決着後は無反応にする（他の操作と同じ防御）。
   *
   * **ここでは記録しない。** 捨札が成立したかを知っているのはドメインだけで、
   * ここで数えると「押したが捨てられなかった」ぶんまで数えてしまう
   * （最終レビュー指摘3）。記録はドメインの `discarded` イベントを受けて行う。
   * `handIndex` も event 側（`event.handIndex`）から取る（反復6）。ここで
   * 押された添字を控えて後で対応付ける方式は、同一 tick に複数の捨札要求が
   * 積まれ一部が不成立になった場合にずれるため採らない
   * （反復6 最終レビュー指摘1・`combat-state.ts` の `discarded` イベントの
   * docstring を参照）。
   */
  const discardCard = useCallback(
    (handIndex: number) => {
      if (isHeld || state.outcome !== 'playing') return;
      pendingRef.current.push({ kind: 'discard', handIndex });
      // 手札は配列で、捨てると後続の札が前へ詰まる。選択中の札そのものを
      // 捨てたら選択解除、選択中より前を捨てたら選択位置も1つ前へずらさないと、
      // selectedIndex が別の実在カードを指したままになり、盤面クリックで
      // ユーザーが選んだつもりのないカードが置かれてしまう。
      setSelectedIndex((current) => {
        if (current === null) return null;
        if (current === handIndex) return null;
        return current > handIndex ? current - 1 : current;
      });
    },
    [isHeld, state.outcome]
  );

  /**
   * 徴発の候補から1枚選ぶ。UI から到達する唯一の入口（DeckBuilder の validateDeck と同様、判定はドメイン側）
   *
   * 一時停止中・決着後は選んでも無反応にする（LevyChoice 側の disabled 表示と合わせた二重の防御。指摘B）
   */
  const chooseLevy = useCallback(
    (index: number) => {
      if (isHeld || state.outcome !== 'playing') return;
      pendingRef.current.push({ kind: 'choose-levy', optionIndex: index });
    },
    [isHeld, state.outcome]
  );

  /**
   * 盤面セルへの唯一の入口（UI はこれだけを呼ぶ）
   *
   * カード選択中（反復7 段階2・設計書 §4.3 #4 で変更）:
   *   設置物のあるセル → 能力表示（選択は保つ。配置も再点火もしない）
   *   それ以外のセル → 配置（敵がいても配置。経路に壁を置く操作を奪わない。敵は選択を外してから開く）
   *   占有セルには canPlaceAt がもともと置かせないので、能力表示に回しても失う操作は無い。
   *   段階1 までは選択中のタップがすべて配置に抜け、能力表示が一度も開かれなかった（§3.8）。
   * 選択なし（設計書 §5.2 の優先順位に敵を足した）:
   *   再点火可能な燠火（cooldownLeft === 0）→ 再点火。それ以外の設置物 → 能力表示の開閉。
   *   敵のいるセル → その敵の種類の能力表示の開閉（enemyIdAtCell）。
   *   何も無いセル → 能力表示を閉じる。
   */
  const interactCell = useCallback(
    (pos: CellPos) => {
      if (isHeld) return;
      if (selectedIndex !== null) {
        if (!toggleInspect(pos, true)) clickCell(pos);
        return;
      }
      const emberIndex = state.embers.findIndex(
        (ember) => ember.pos.x === pos.x && ember.pos.y === pos.y && ember.cooldownLeft === 0
      );
      if (emberIndex !== -1) {
        reactivate(emberIndex);
        return;
      }
      if (toggleInspect(pos, false)) return;
      const enemyId = enemyIdAtCell(state.enemies, map, pos);
      if (enemyId !== undefined) {
        toggleEnemyInspect(enemyId, 'cell');
        return;
      }
      closeInspection();
    },
    [isHeld, selectedIndex, state.embers, state.enemies, map, clickCell, reactivate, toggleInspect, toggleEnemyInspect, closeInspection]
  );

  // StrictMode は useState の関数型 updater を二重に呼び出すことがあるため、
  // ログ記録は updater の外（レンダー時点の isPaused を使うコールバック本体）で行う
  const togglePause = useCallback(() => {
    logRef.current.record({
      kind: isPaused ? 'resumed' : 'paused',
      runId,
      tick: state.tick,
    });
    setIsPaused((current) => !current);
    setSelectedIndex(null);
    closeInspection();
  }, [isPaused, runId, state.tick, closeInspection]);

  /**
   * ランを再開始する（同じデッキで、シードだけ変える）
   *
   * デッキを組み直したい場合は呼び出し側（AshenRampartGame）が構築画面に戻すため、
   * ここでは扱わない。引数を省略すると毎回新しいシードになる（`createSeed`）。
   */
  const restart = useCallback(
    (nextSeed?: number) => {
      const seedToUse = nextSeed ?? createSeed();
      pendingRef.current = [];
      setSelectedIndex(null);
      closeInspection();
      setIsPaused(false);
      setEffects([]);
      resetNotices();
      resetRunLog();
      setRunSeed(seedToUse);
      const nextState = startRunWithDeck(cards, new SeededRandom(seedToUse));
      setState(nextState);
      resetTally(nextState);
      setRunId(createRunId());
    },
    [cards, closeInspection, resetNotices, resetRunLog, resetTally]
  );

  const noteRun = useCallback(
    (text: string) => {
      logRef.current.record({ kind: 'run_note', runId, text });
    },
    [runId]
  );

  const exportLogJson = useCallback(
    () => JSON.stringify(logRef.current.exportAll(), null, 2),
    []
  );

  // 開いている設置物が「敵の射程内」か（§3.5.1）。選択に結び付いた threatenedCells ではなく
  // reachCells から判定する（threatenedCells だと選択を外したときにチップが消える）
  const inspectedPlateInReach =
    inspection.inspectedPlate !== undefined && isPlateInEnemyReach(inspection.inspectedPlate, reachCells);

  return {
    state,
    map,
    // 画面には出さない。テストがランのシードを確かめるために使う
    runSeed,
    levyOptions: state.levyOptions,
    selectedIndex,
    ...placementView,
    isPaused,
    effects,
    ...notices,
    selectCard,
    clickCell,
    reactivate,
    discardCard,
    chooseLevy,
    interactCell,
    togglePause,
    restart,
    noteRun,
    exportLogJson,
    summary: summarize(tally, cards),
    /**
     * このステージで倒した敵の数（結果画面の振り返りへ渡す）
     *
     * 集計（tally）からではなく状態から数える。tally は effect で tick ごとに足し込むので、
     * 複数の tick が1回の描画にまとまると途中の撃破が落ちる（defeated-count.ts）
     */
    enemiesDefeated: countDefeatedEnemies(state),
    ...inspection,
    inspectedPlateInReach,
  };
};
