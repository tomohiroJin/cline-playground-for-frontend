/**
 * 灰燼の城壁 - 能力表示の開閉
 *
 * 設置物と敵の種類のどちらか一方だけを開く。開いたときだけ行動ログに残す。
 */
import { useCallback, useState, type RefObject } from 'react';
import type { CellPos, StageMap } from '../domain/board/stage-map';
import type { CombatState } from '../domain/combat/combat-state';
import type { EnemyInspectSource, PlayLogPort } from '../application/ports/play-log-port';
import { buildPlates, plateKeyOf, type PlateModel } from './board-plates';

interface UseInspectionOptions {
  logRef: RefObject<PlayLogPort>;
  runId: string;
  state: CombatState;
  map: StageMap;
  isPaused: boolean;
  selectedIndex: number | null;
  /** 設置物の能力表示を開いたときに呼ぶ（run_tally の回数に数える） */
  onPlateInspected: () => void;
}

export const useInspection = ({
  logRef,
  runId,
  state,
  map,
  isPaused,
  selectedIndex,
  onPlateInspected,
}: UseInspectionOptions) => {
  // 能力表示の対象。座標ではなく plateKeyOf の文字列で持つ。設置物が壊れて
  // 消えたときに、次の描画で自動的に対象が失われる（別途クリアする処理が要らない）
  const [inspectedKey, setInspectedKey] = useState<string | null>(null);
  // 敵の種類の能力表示（反復7 段階2・§4.3 #4）。設置物の能力表示（inspectedKey）とは排他
  const [inspectedEnemyId, setInspectedEnemyId] = useState<string | null>(null);

  /** 開いている能力表示を閉じる */
  const closeInspection = useCallback(() => {
    setInspectedKey(null);
    setInspectedEnemyId(null);
  }, []);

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
      onPlateInspected();
      setInspectedEnemyId(null);
      setInspectedKey(key);
      return true;
    },
    [logRef, state, map, inspectedKey, runId, onPlateInspected]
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
    [logRef, isPaused, inspectedEnemyId, runId, selectedIndex, state.tick]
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

  // 座標ではなく key で持つため、設置物が壊れて消えれば buildPlates の結果に
  // 現れなくなり自動的に undefined へ戻る
  const inspectedPlate: PlateModel | undefined =
    inspectedKey === null
      ? undefined
      : buildPlates(state, map).find((plate) => plate.key === inspectedKey);

  return {
    inspectedPlate,
    inspectedEnemyId: inspectedEnemyId ?? undefined,
    toggleInspect,
    toggleEnemyInspect,
    inspectEnemy,
    closeInspection,
  };
};
