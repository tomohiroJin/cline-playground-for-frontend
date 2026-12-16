/**
 * 灰燼の城壁 - 行動ログポート（スキーマ v9）
 *
 * 反復0の教訓により、記録する項目はすべて判定に使う。
 * 判定に使わない項目は記録しない（設計書 §11 ログスキーマ v2）。
 */

import type { OverflowOrigin } from '../../domain/combat/combat-state';
import type { StageTempo } from '../../domain/expedition/stage-definition';

/** 現在の反復番号。反復を進めるたびに必ず更新する */
export const CURRENT_ITERATION = 8;

/** 敵の能力表示を開いた入口（反復7 段階2） */
export type EnemyInspectSource = 'legend' | 'cell';

export type PlayLogEventBody =
  | {
      kind: 'run_started';
      runId: string;
      iteration: number;
      /**
       * `expeditionId` が付くとき（反復7）、この値は**遠征のシード**であり、
       * このステージ単体のシードではない。ステージのシャッフルは
       * `derivedSeed(seed, 'shuffle', stageIndex)`（start-expedition.ts）で
       * ここから導出する。
       */
      seed: number;
      /** 使用したデッキのカードID列（反復4の判定項目1「使われなかったカード種」の分母） */
      deckCards: string[];
      /**
       * 遠征のどのステージのランか（反復7）
       *
       * ステージ内のイベント（`card_played` 等）は `runId` しか持たない。
       * `runId → (expeditionId, stageIndex)` をここで1回だけ結ぶことで、
       * 全イベントへ識別子を付けずにステージ単位の集計（反復7の判定項目3・4）ができる。
       */
      expeditionId?: string;
      stageIndex?: number;
    }
  | { kind: 'card_drawn'; runId: string; cardId: string; tick: number }
  | { kind: 'card_played'; runId: string; cardId: string; tick: number; mana: number; x?: number; y?: number }
  /**
   * 手札上限で墓地へ落ちた（`run_tally.overflowCount` を数え直すための生イベント）
   *
   * `origin` は反復5 の判定後の敵対的検証で追加した。それまでドロー由来と
   * 徴発由来が同じイベントに潰れており、**ログから区別できなかった**。
   * 反復5 は「tick 680 の溢れ＝最後の1枚を引いた瞬間」を判定の根拠に使ったが、
   * 由来を確かめる手段が無く、徴発が偶然未使用だったために成立していただけである
   * （判定記録 2026-08-14 §3.3・§5.4）。
   */
  | {
      kind: 'card_discarded_overflow';
      runId: string;
      cardId: string;
      tick: number;
      origin: OverflowOrigin;
    }
  | { kind: 'wave_preview_shown'; runId: string; tick: number; content: string }
  /**
   * 燠火の再点火（反復6 で `emberIndex` を追加）
   *
   * tick だけでは、燠火が2基以上あるときにどちらを点けたか分からず、
   * **操作列からランを再生できない**（設計書 §4.4）。
   */
  | { kind: 'reactivated'; runId: string; tick: number; emberIndex: number }
  | { kind: 'paused'; runId: string; tick: number }
  | { kind: 'resumed'; runId: string; tick: number }
  | { kind: 'run_ended'; runId: string; outcome: 'won' | 'lost'; tick: number; handRemaining: string[] }
  | { kind: 'run_note'; runId: string; text: string }
  /**
   * 能力表示を開いた（反復4。反復7 段階2 で duringCardSelection を追加）
   *
   * 段階2 でカード選択中にも開けるようにした（設計書 §4.3 #4）。判定項目9(b) を
   * 読むとき、選択中に開いたか（置き場所を決めながら確かめたか）を区別する。
   */
  | { kind: 'inspect_opened'; runId: string; cardId: string; tick: number; duringCardSelection: boolean }
  /**
   * 敵の種類の能力表示を開いた（反復7 段階2・設計書 §4.3 #4・判定項目9(b)）
   *
   * `source` は入口（凡例のボタンか、敵のいる盤面のセルか）。セルからは札を選んでいない
   * ときしか開けないので、`source: 'cell'` の `duringCardSelection` は常に false。
   * 判定項目9(b) は、このうち `enemyId` が盾衛（warden）・癒し手（mender）のものを数える。
   * 閉じたときは記録しない。
   */
  | {
      kind: 'enemy_inspected';
      runId: string;
      enemyId: string;
      source: EnemyInspectSource;
      duringCardSelection: boolean;
      tick: number;
    }
  /**
   * 手動の捨札（反復6 で `handIndex` を追加）
   *
   * `discardFromHand` は添字で消すため、同名札が手札に複数あると
   * cardId だけでは手札配列を再現できず、以後の添字解釈が全部ずれる。
   */
  | { kind: 'card_discarded_manual'; runId: string; cardId: string; tick: number; handIndex: number }
  /**
   * 守り手が壊されて盤面から消えた（反復5・最終レビュー指摘1）
   *
   * 反復5の判定項目5（`unitsLost`）はこの反復の看板指標であり、設計書 §8.5 の
   * 反証条件2本（3ラン合計0 なら No／1ランあたり10体以上なら No）の直接の入力である。
   * それが `run_tally` の集計値だけにしか無いと、**間違っていても判定者に
   * 確かめる手段が無い**（前反復で「画面は正しいのに貼り付けた JSON だけが
   * 間違っている」が出荷寸前まで行っている）。生イベントを残し、
   * 判定者が集計値を数え直せるようにする。
   */
  | { kind: 'unit_lost'; runId: string; cardId: string; tick: number; x: number; y: number }
  /** 敵が砦に到達した（漏れ）。`run_tally.lifeLostToLeak` を数え直すための生イベント */
  | { kind: 'enemy_leaked'; runId: string; tick: number }
  /**
   * 山札が尽きた瞬間（反復6 で新設）
   *
   * 反復5 の申し送り「山札枯渇時の手札の中身とマナ余剰」は、
   * **記録経路が無いまま観察項目に載っていた**（設計書 §7.12）。
   * 枚数だけでは足りず、中身と余剰資源を併せて見る必要がある。
   */
  | { kind: 'draw_pile_exhausted'; runId: string; tick: number; hand: string[]; mana: number }
  /** 遠征の開始（反復7）。`stageIds` は抽選済みの3ステージ */
  | {
      kind: 'expedition_started';
      expeditionId: string;
      iteration: number;
      seed: number;
      stageIds: string[];
      /** stageIds と同じ長さ・同じ順のステージの型（反復8） */
      stageTempos: StageTempo[];
      initialDeckCards: string[];
    }
  /** ステージの開始（反復7の判定項目3・4）。`life` はそのステージ開始時の持ち越しライフ */
  | {
      kind: 'stage_started';
      expeditionId: string;
      stageIndex: number;
      stageId: string;
      tier: number;
      life: number;
      deckCards: string[];
    }
  /** 獲得の提示（反復7の判定項目1）。`offerIndex` は遠征内で0始まり */
  | { kind: 'card_offered'; expeditionId: string; offerIndex: number; offered: string[] }
  /**
   * 獲得＝強化の選択（反復7・強化の設計書 §5・スキーマ v8）
   *
   * v7 の `card_acquired`（札を足す獲得）を置き換えた。`cardId` は強化した札の
   * **基の id**（`ballista` であって `ballista+` ではない）、`offered` は3択の基の id。
   * 選ばなかった札を `offered` に残す。選択の情報量は「何を捨てたか」の側にある。
   * `offerIndex`（0＝層1 の後・1＝層2 の後）で、強化が効き始めるステージを特定する
   * （判定項目2a）。
   */
  | {
      kind: 'card_upgraded';
      expeditionId: string;
      offerIndex: number;
      cardId: string;
      offered: string[];
    }
  /**
   * 遠征の決着（反復7の判定項目7）
   *
   * `reachedTier3` は「層3 のステージに挑んだか」。層3 で敗れても true。
   */
  | {
      kind: 'expedition_ended';
      expeditionId: string;
      outcome: 'cleared' | 'failed';
      stagesCleared: number;
      reachedTier3: boolean;
      /** 強化した札の**基の id** の並び（名前は v7 の「獲得」のまま。スキーマ v8） */
      acquired: string[];
      life: number;
    }
  /** 遠征の振り返り（反復7の判定項目8・9(a) の材料） */
  | { kind: 'expedition_note'; expeditionId: string; text: string }
  /**
   * 途中でやめた遠征（反復7 段階2・設計書 §4.0 c）
   *
   * ホームへ戻る・再読み込みで遠征が消えても、その場では何も記録できない
   * （アンマウント時の記録は StrictMode の二重実行で誤発火する）。そこで
   * **次の遠征を始めるとき**に、決着の無い遠征をこのイベントで閉じる。
   * `lastStageIndex` は最後に始めたステージ番号。1つも始めていなければ -1。
   * 判定では、この遠征を3遠征にも各項目の分母にも数えない（設計書 §2）。
   */
  | { kind: 'expedition_abandoned'; expeditionId: string; lastStageIndex: number }
  | {
      /**
       * 決着時の集計スナップショット（反復4で追加、反復5でスキーマ v4 へ拡張）
       *
       * 反復1〜3 は集計が判定者へ届かなかった。生イベント列だけを渡しても
       * 判定者が自分で集計し直す必要があったためである。判定に使う数値を
       * ここへ入れ、コピー1回で判定項目が揃うようにする（設計書 §9）。
       *
       * **判定項目の番号は必ず反復名とセットで書くこと。** 番号は反復ごとに
       * 振り直されるが、フィールドは積み上がって残るため、番号だけを書くと
       * 別の反復の項目と衝突する（実際に「判定項目2」が反復4の手動の捨札と
       * 反復5の溢れ回数の両方を指す状態になっていた）。
       */
      kind: 'run_tally';
      runId: string;
      iteration: number;
      /** 反復4の判定項目1: 一度も出さなかった札 */
      unusedCardIds: string[];
      /**
       * 反復4の判定項目2 ／ 反復5の判定項目1: 手動で捨てた回数
       *
       * 数えているのは**実際に捨てられた回数**（ドメインの `discarded` イベント）であり、
       * 捨札ボタンを押した回数ではない。生ログの `card_discarded_manual` は同じ
       * イベントから出るため、件数は必ず一致する（反復5・最終レビュー指摘3）。
       */
      manualDiscards: number;
      /** 反復4の判定項目3: 能力表示を開いた回数（反復5では継続観察） */
      inspectOpens: number;
      /** 反復4の判定項目4: 置けない場所をタップした回数 */
      rejectedTarget: number;
      /** 反復3から継続観察する項目 */
      laneAllocation: number[];
      placedOnPath: number;
      placedOffPath: number;
      /** 反復3から継続観察。**反復5では判定項目5**（看板指標。上の `unit_lost` で数え直せる） */
      unitsLost: Record<string, number>;
      ravenDefeatAverage: number;
      ravenDefeatCount: number;
      costHistogram: number[];
      /** 反復5の判定項目2: 手札上限で墓地へ落ちた枚数 */
      overflowCount: number;
      /** ライフ内訳（反復5・設計書 §5.4） */
      lifeLostToOverflow: number;
      lifeLostToLeak: number;
      /** 反復5の判定項目6: 最後にカードを出した tick と決着 tick */
      lastPlayTick: number;
      endTick: number;
      /** 山札が尽きた tick。0 なら尽きなかった（反復5） */
      drawPileExhaustedTick: number;
      /**
       * 反復7の判定項目6: そのステージのマナ収入の合計（初期マナ＋城の基本収入＋魔力炉の産出）
       *
       * 反復6 §7.2: 魔力炉が最大3枚に減りステージも短いので、残マナの絶対値は比べられない。
       * 「最後の1手の残マナ ÷ 総マナ収入」の分母。
       */
      manaIncomeTotal: number;
      /**
       * 反復7の判定項目6: 最後に札を出した tick が終わった時点でのマナ。
       * 0 なら一度も出していないか使い切った
       *
       * 「出した直後（支払い後）」ではない。同じ tick の魔力炉の産出も
       * 乗った後の値で、`card_played.mana`（このファイル）と同じ定義。
       */
      lastPlayMana: number;
    };

export type PlayLogEvent = PlayLogEventBody & { at: number };

export interface PlayLogExport {
  version: number;
  events: PlayLogEvent[];
}

export interface PlayLogPort {
  record(event: PlayLogEventBody): void;
  exportAll(): PlayLogExport;
}

/** ラン識別子を生成する（決定性は不要。ドメイン乱数とは無関係） */
export const createRunId = (): string =>
  `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** 遠征識別子を生成する（決定性は不要。ドメイン乱数とは無関係） */
export const createExpeditionId = (): string =>
  `exp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
