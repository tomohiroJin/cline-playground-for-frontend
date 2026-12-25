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
import { placeableCells as computePlaceableCells } from '../domain/combat/placement';
import type { PlayerAction } from '../domain/combat/player-actions';
import { enemyReachCells } from '../domain/combat/enemy-reach';
import { buildPlates, plateKeyOf, type PlateModel } from './board-plates';
import { placementMaskOf } from './placement-mask';
import { isPlateInEnemyReach } from './enemy-reach-chip';
import { nextWavePreview } from './wave-preview';
import { decideBattleAnnouncement } from './battle-announcement';
import { advanceEffects, type Effect } from './combat-effects';
import { rejectionText } from './rejection-text';
import { lifeLossReason as deriveLifeLossReason } from './life-loss-reason';
import { accumulateTick, emptyTally, summarize, type RunTally } from './run-summary';
import { startRunWithDeck, createSeed } from '../application/use-cases/start-run';
import { SeededRandom } from '../infrastructure/random/seeded-random';
import { LocalStoragePlayLog } from '../infrastructure/play-log/local-storage-play-log';
import {
  createRunId,
  CURRENT_ITERATION,
  type PlayLogPort,
  type EnemyInspectSource,
} from '../application/ports/play-log-port';
import { enemyIdAtCell } from './enemy-at-cell';

export const TICK_INTERVAL_MS = 100;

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
}

export const useAshenRampartGame = ({
  cards,
  seed,
  playLog,
  map = PLAINS_MAP,
  initialState,
  expeditionId,
  stageIndex,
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
  const [overflowNotice, setOverflowNotice] = useState<string | undefined>(undefined);
  const [effects, setEffects] = useState<readonly Effect[]>([]);
  const [announcement, setAnnouncement] = useState<string | undefined>(undefined);
  const announceUntilRef = useRef(0);
  const [rejectionNotice, setRejectionNotice] = useState<string | undefined>(undefined);
  const rejectionUntilRef = useRef(0);
  const [lifeLossReason, setLifeLossReason] = useState<string | undefined>(undefined);
  const lifeLossReasonUntilRef = useRef(0);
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
  // 能力表示の対象。座標ではなく plateKeyOf の文字列で持つ。設置物が壊れて
  // 消えたときに、次の描画で自動的に対象が失われる（別途クリアする処理が要らない）
  const [inspectedKey, setInspectedKey] = useState<string | null>(null);
  // 敵の種類の能力表示（反復7 段階2・§4.3 #4）。設置物の能力表示（inspectedKey）とは排他
  const [inspectedEnemyId, setInspectedEnemyId] = useState<string | null>(null);
  // 決着時に run_tally へ載せる集計用 ref（判定項目3）。
  // 手動の捨札は ref ではなく tally（ドメインの discarded イベント）から取る
  const inspectOpensRef = useRef(0);
  const prevStateRef = useRef<CombatState>(state);
  // レンダーごとに matchMedia を読まないよう、初期化関数で1度だけ解決する
  const [prefersReducedMotion] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const noticeUntilRef = useRef(0);
  const pendingRef = useRef<PlayerAction[]>([]);
  const loggedRunIdsRef = useRef<Set<string>>(new Set());
  /** run_tally を記録済みの runId。1ランにつき1件だけに抑えるためのガード */
  const talliedRunIdRef = useRef<string | null>(null);
  /** 直前に記録した予告の内容。切り替わった tick でだけ記録するためのガード */
  const lastPreviewRef = useRef<string | undefined>(undefined);
  /** 直前に読み上げたウェーブ番号。切り替わった tick でだけ読み上げるためのガード */
  const lastAnnouncedWaveRef = useRef(0);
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
  }, [runId, runSeed, cards, expeditionId, stageIndex]);

  // ゲームループ。一時停止中と決着後は進めない
  useEffect(() => {
    if (isPaused || state.outcome !== 'playing') return undefined;
    const timer = setInterval(() => {
      // StrictMode は useState の関数型 updater を二重に呼び出すことがあるため、
      // ref の読み取り・クリアは updater の外（副作用なし）で行う（togglePause と同じ対策）
      const actions = pendingRef.current;
      pendingRef.current = [];
      setState((current) => stepTick(current, actions, map));
    }, TICK_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isPaused, state.outcome, map]);

  // tick イベントを寿命付きエフェクトへ変換する。
  // events は毎 tick 置き換わるため、この tick のうちに座標へ解決する
  useEffect(() => {
    setEffects((current) =>
      advanceEffects(current, state, map, { reducedMotion: prefersReducedMotion })
    );
  }, [state, prefersReducedMotion, map]);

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

  // tick イベントをログと通知へ流す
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
        setOverflowNotice(getCardDefinition(event.cardId).name);
        noticeUntilRef.current = state.tick + OVERFLOW_NOTICE_TICKS;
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
    if (state.tick >= noticeUntilRef.current) setOverflowNotice(undefined);
  }, [state.events, state.tick, state.mana, runId]);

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
  }, [state.deck.drawPile.length, state.deck.hand, state.mana, state.tick, runId]);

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
  }, [state, runId, map]);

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
  }, [state.outcome, state.tick, state.deck.hand, runId]);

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
  }, [state.outcome, runId, cards]);

  const placeableCells: CellPos[] = (() => {
    if (selectedIndex === null || isPaused) return [];
    const cardId = state.deck.hand[selectedIndex];
    if (cardId === undefined) return [];
    const card = getCardDefinition(cardId);
    if (placementKindOf(card) === 'none') return [];
    // 設置マスの規則が消え、カード種別ごとに置ける範囲が変わる（砦禁止・魔力炉は経路外限定等）。
    // 判定はドメイン（placement の placeableCells）に一元化し、ここでは呼ぶだけにする
    return computePlaceableCells(state, card, map);
  })();

  // 配置の要る札を選んでいる間（反復7 画面の寸法 §3.5）。射程の知らせ・影・網目の条件をここに揃える
  // getCardDefinition は未知の id で例外を投げる（card-pool.ts）ので、手札に無い添字は先に外す
  const selectedCardId = selectedIndex === null || isPaused ? undefined : state.deck.hand[selectedIndex];
  const selectedCard = selectedCardId === undefined ? undefined : getCardDefinition(selectedCardId);
  const isPlacing = selectedCard !== undefined && placementKindOf(selectedCard) !== 'none';
  // 魔力炉の配置待ちは domain の placeableCells が見ない（placement.ts の canPlaceAt）。
  // placeableCells は較正のシミュレーションも使うので、見せ方だけをここで変える
  const isWaiting = isPlacing && selectedCard.type === 'reactor' && state.placeCooldown > 0;
  const mask = placementMaskOf({
    map,
    placeable: placeableCells,
    occupied: buildPlates(state, map).map((plate) => plate.pos),
    isPlacing,
    isWaiting,
  });

  // 敵の射程が届く経路外セル（反復7 段階2・§4.3 #5）。台本と地図だけから静的に求まるので
  // ステージの間は一度だけ計算する
  const reachCells = useMemo(() => enemyReachCells(map, state.waves), [map, state.waves]);
  // 射程のセル（読み上げの「敵の射程内」と乗せたマスの知らせ）は守り手を選んでいる間だけ返す
  // （画面の寸法の設計書 §3.5.1 決まったこと1・§3.5.2。射程攻撃を受けるのは守り手だけ）。
  // 置けるセルの有無には結び付けない（配置待ちの間に守り手を選んでも返す）。網目の条件 isPlacing は変えない
  const isGuardPlacing = isPlacing && placementKindOf(selectedCard) === 'unit';
  const threatenedCells: readonly CellPos[] = isGuardPlacing ? reachCells : [];
  // 乗せたマスの影に使う札（§3.5.2）。魔力炉の配置待ちでも id は返す（影は見せる置けるセルが空なので出ない）
  const placingCardId = isPlacing ? selectedCardId : undefined;

  const selectCard = useCallback(
    (handIndex: number) => {
      if (isPaused) return;
      const cardId = state.deck.hand[handIndex];
      if (cardId === undefined) return;
      const card = getCardDefinition(cardId);
      // カードを選んだのに前の能力表示が残っていると誤読するため閉じる
      setInspectedKey(null);
      setInspectedEnemyId(null);
      if (placementKindOf(card) === 'none') {
        pendingRef.current.push({ kind: 'play-card', handIndex });
        setSelectedIndex(null);
        return;
      }
      setSelectedIndex((current) => (current === handIndex ? null : handIndex));
    },
    [isPaused, state.deck.hand]
  );

  const clickCell = useCallback(
    (pos: CellPos) => {
      if (isPaused || selectedIndex === null) return;
      pendingRef.current.push({ kind: 'play-card', handIndex: selectedIndex, pos });
      setSelectedIndex(null);
    },
    [isPaused, selectedIndex]
  );

  const reactivate = useCallback(
    (emberIndex: number) => {
      if (isPaused) return;
      pendingRef.current.push({ kind: 'reactivate', emberIndex });
    },
    [isPaused]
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
      if (isPaused || state.outcome !== 'playing') return;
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
    [isPaused, state.outcome]
  );

  /**
   * 徴発の候補から1枚選ぶ。UI から到達する唯一の入口（DeckBuilder の validateDeck と同様、判定はドメイン側）
   *
   * 一時停止中・決着後は選んでも無反応にする（LevyChoice 側の disabled 表示と合わせた二重の防御。指摘B）
   */
  const chooseLevy = useCallback(
    (index: number) => {
      if (isPaused || state.outcome !== 'playing') return;
      pendingRef.current.push({ kind: 'choose-levy', optionIndex: index });
    },
    [isPaused, state.outcome]
  );

  /**
   * 能力表示を開閉する。そのセルに設置物が無ければ何もせず false を返す
   *
   * 記録は updater の外で行う（StrictMode の二重呼び出し対策。togglePause と同じ理由）。
   */
  const toggleInspect = useCallback(
    (pos: CellPos, isDuringCardSelection: boolean): boolean => {
      const key = plateKeyOf(pos);
      const plate = buildPlates(state, map).find((candidate) => candidate.key === key);
      if (!plate) return false;
      if (inspectedKey === key) {
        setInspectedKey(null);
        return true;
      }
      logRef.current.record({
        kind: 'inspect_opened',
        runId,
        cardId: plate.cardId,
        tick: state.tick,
        duringCardSelection: isDuringCardSelection,
      });
      inspectOpensRef.current += 1;
      setInspectedEnemyId(null);
      setInspectedKey(key);
      return true;
    },
    [state, map, inspectedKey, runId]
  );

  /**
   * 敵の種類の能力表示を開閉する（反復7 段階2・設計書 §4.3 #4・判定項目9(b)）
   *
   * 同じ種類をもう一度選ぶと閉じる。開いたときだけ enemy_inspected を1件記録する
   * （閉じたときは記録しない。inspect_opened と同じ）。記録は updater の外で行う
   * （StrictMode の二重呼び出し対策。toggleInspect と同じ理由）。
   * run_tally の inspectOpens には数えない（設置物の能力表示の回数のまま意味を変えない）。
   */
  const toggleEnemyInspect = useCallback(
    (enemyId: string, source: EnemyInspectSource) => {
      if (isPaused) return;
      if (inspectedEnemyId === enemyId) {
        setInspectedEnemyId(null);
        return;
      }
      logRef.current.record({
        kind: 'enemy_inspected',
        runId,
        enemyId,
        source,
        duringCardSelection: selectedIndex !== null,
        tick: state.tick,
      });
      setInspectedKey(null);
      setInspectedEnemyId(enemyId);
    },
    [isPaused, inspectedEnemyId, runId, selectedIndex, state.tick]
  );

  /**
   * 凡例から敵の能力表示を開閉する（札の選択は保つ）
   *
   * 画面の寸法（設計書 §3.3）で凡例を押せない一覧に置き換え、UI からは呼ばれなくなった。
   * ログの source: 'legend' の型の互換（設計書 §6.1）とテストのために残す。
   */
  const inspectEnemy = useCallback(
    (enemyId: string) => toggleEnemyInspect(enemyId, 'legend'),
    [toggleEnemyInspect]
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
      if (isPaused) return;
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
      setInspectedKey(null);
      setInspectedEnemyId(null);
    },
    [isPaused, selectedIndex, state.embers, state.enemies, map, clickCell, reactivate, toggleInspect, toggleEnemyInspect]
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
    setInspectedKey(null);
    setInspectedEnemyId(null);
  }, [isPaused, runId, state.tick]);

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
      setInspectedKey(null);
      setInspectedEnemyId(null);
      setIsPaused(false);
      setOverflowNotice(undefined);
      setEffects([]);
      setAnnouncement(undefined);
      announceUntilRef.current = 0;
      setRejectionNotice(undefined);
      rejectionUntilRef.current = 0;
      setLifeLossReason(undefined);
      lifeLossReasonUntilRef.current = 0;
      lastPreviewRef.current = undefined;
      lastAnnouncedWaveRef.current = 0;
      tallyRef.current = emptyTally();
      setTally(tallyRef.current);
      inspectOpensRef.current = 0;
      drawPileExhaustedLoggedRef.current = false;
      setRunSeed(seedToUse);
      const nextState = startRunWithDeck(cards, new SeededRandom(seedToUse));
      setState(nextState);
      prevStateRef.current = nextState;
      setRunId(createRunId());
    },
    [cards]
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

  // 座標ではなく key で持つため、設置物が壊れて消えれば buildPlates の結果に
  // 現れなくなり自動的に undefined へ戻る
  const inspectedPlate: PlateModel | undefined =
    inspectedKey === null
      ? undefined
      : buildPlates(state, map).find((plate) => plate.key === inspectedKey);
  // 開いている設置物が「敵の射程内」か（§3.5.1）。選択に結び付いた threatenedCells ではなく
  // reachCells から判定する（threatenedCells だと選択を外したときにチップが消える）
  const inspectedPlateInReach = inspectedPlate !== undefined && isPlateInEnemyReach(inspectedPlate, reachCells);

  return {
    state,
    map,
    // 画面には出さない。テストがランのシードを確かめるために使う
    runSeed,
    levyOptions: state.levyOptions,
    selectedIndex,
    placeableCells,
    visiblePlaceableCells: mask.visiblePlaceable,
    blockedCells: mask.blocked,
    threatenedCells,
    placingCardId,
    isPaused,
    overflowNotice,
    effects,
    announcement,
    rejectionNotice,
    lifeLossReason,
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
    inspectedPlate,
    inspectedPlateInReach,
    inspectedEnemyId: inspectedEnemyId ?? undefined,
    inspectEnemy,
  };
};
