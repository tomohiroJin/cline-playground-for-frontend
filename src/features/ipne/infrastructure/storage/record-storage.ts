/**
 * IPNE ゲーム記録システム
 *
 * ゲームクリア記録の保存・読み込み・ベスト記録管理を担当
 */

import { GameRecord, BestRecords, RatingValue } from '../../domain/types/game-state';
import { PlayerClassValue } from '../../domain/types/player';
import {
  StorageProvider,
  createBrowserStorageProvider,
  NOOP_STORAGE_PROVIDER,
} from './storage-provider';
import { ClockProvider } from '../../domain/ports/clock-provider';
import { DateClockProvider } from '../clock/clock-provider';

/** ローカルストレージのキー */
export const STORAGE_KEYS = {
  BEST_RECORDS: 'ipne_best_records',
  TUTORIAL_COMPLETED: 'ipne_tutorial_completed',
} as const;

let recordStorageProvider: StorageProvider = createBrowserStorageProvider();
let recordClockProvider: ClockProvider = new DateClockProvider();

/**
 * 記録モジュールのストレージ依存を差し替える
 * @param provider ストレージプロバイダ
 */
export function setRecordStorageProvider(provider: StorageProvider): void {
  recordStorageProvider = provider;
}

/**
 * 記録モジュールのストレージ依存をデフォルトに戻す
 */
export function resetRecordStorageProvider(): void {
  recordStorageProvider = createBrowserStorageProvider();
}

/**
 * 記録モジュールの時刻依存を差し替える
 * @param provider クロックプロバイダ
 */
export function setRecordClockProvider(provider: ClockProvider): void {
  recordClockProvider = provider;
}

/**
 * 記録モジュールの時刻依存をデフォルトに戻す
 */
export function resetRecordClockProvider(): void {
  recordClockProvider = new DateClockProvider();
}

function getRecordStorageProvider(): StorageProvider {
  return recordStorageProvider ?? NOOP_STORAGE_PROVIDER;
}

/**
 * チュートリアルを見終えたか（スキップを含む）
 */
export function isTutorialCompleted(): boolean {
  try {
    return getRecordStorageProvider().getItem(STORAGE_KEYS.TUTORIAL_COMPLETED) !== null;
  } catch {
    return false;
  }
}

/**
 * チュートリアルを見終えたことを保存する
 */
export function completeTutorial(): void {
  try {
    getRecordStorageProvider().setItem(STORAGE_KEYS.TUTORIAL_COMPLETED, 'true');
  } catch {
    console.warn('チュートリアルの既読を保存できませんでした');
  }
}

/**
 * 新しいゲーム記録を作成する
 * @param time クリアタイム（ミリ秒）
 * @param rating 評価ランク
 * @param playerClass プレイヤーの職業
 * @returns ゲーム記録
 */
export function createRecord(
  time: number,
  rating: RatingValue,
  playerClass: PlayerClassValue
): GameRecord {
  const now = recordClockProvider.now();
  return {
    time,
    rating,
    playerClass,
    date: new Date(now).toISOString(),
  };
}

/**
 * ベスト記録をローカルストレージから読み込む
 * @returns ベスト記録（存在しない場合は空オブジェクト）
 */
export function loadBestRecords(): BestRecords {
  const storage = getRecordStorageProvider();
  try {
    const stored = storage.getItem(STORAGE_KEYS.BEST_RECORDS);
    if (stored) {
      return JSON.parse(stored) as BestRecords;
    }
  } catch {
    console.warn('ベスト記録の読み込みに失敗しました');
  }
  return {};
}

/**
 * ベスト記録をローカルストレージに保存する
 * @param records ベスト記録
 */
export function saveBestRecords(records: BestRecords): void {
  const storage = getRecordStorageProvider();
  try {
    storage.setItem(STORAGE_KEYS.BEST_RECORDS, JSON.stringify(records));
  } catch {
    console.warn('ベスト記録の保存に失敗しました');
  }
}

/**
 * 指定された記録がベスト記録かどうかを判定する
 * @param record 判定する記録
 * @param currentBest 現在のベスト記録（存在しない場合はundefined）
 * @returns ベスト記録の場合true
 */
export function isBestRecord(record: GameRecord, currentBest: GameRecord | undefined): boolean {
  // ベスト記録がない場合は常にベスト
  if (!currentBest) {
    return true;
  }
  // タイムが短い方がベスト
  return record.time < currentBest.time;
}

/**
 * ベスト記録を更新する
 * @param record 新しい記録
 * @param records 現在のベスト記録
 * @returns 更新後のベスト記録と更新されたかどうか
 */
export function updateBestRecord(
  record: GameRecord,
  records: BestRecords
): { records: BestRecords; isNewBest: boolean } {
  const currentBest = records[record.playerClass];

  if (isBestRecord(record, currentBest)) {
    const newRecords = {
      ...records,
      [record.playerClass]: record,
    };
    saveBestRecords(newRecords);
    return { records: newRecords, isNewBest: true };
  }

  return { records, isNewBest: false };
}

/**
 * 記録を保存し、必要に応じてベスト記録を更新する
 * @param record 保存する記録
 * @returns 更新後のベスト記録と更新されたかどうか
 */
export function saveRecord(record: GameRecord): { records: BestRecords; isNewBest: boolean } {
  const currentRecords = loadBestRecords();
  return updateBestRecord(record, currentRecords);
}
