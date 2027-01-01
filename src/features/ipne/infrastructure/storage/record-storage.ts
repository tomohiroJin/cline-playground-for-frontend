/**
 * IPNE ゲーム記録システム
 *
 * ゲームクリア記録の保存・読み込み・ベスト記録管理を担当
 */

import { GameRecord, BestRecords, ClassBest, DeepestRecord, Rating, RatingValue } from '../../domain/types/game-state';
import { PlayerClass, PlayerClassValue } from '../../domain/types/player';
import { isDeeper } from '../../domain/services/run-result';
import { findSurveyRecord } from '../../domain/config/survey-records';
import { TOTAL_STAGES, isStageNumber } from '../../domain/config/stage-config';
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
  DEEPEST_RECORDS: 'ipne_deepest_records',
  TUTORIAL_COMPLETED: 'ipne_tutorial_completed',
  SURVEY_RECORDS: 'ipne_survey_records',
  SEEN_TIPS: 'ipne_seen_tips',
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

/** 保存した文字列の並びを読む。壊れていれば空とみなす */
function loadStrings(key: string): string[] {
  try {
    const stored: unknown = JSON.parse(getRecordStorageProvider().getItem(key) ?? '[]');
    return Array.isArray(stored) ? stored.filter((value): value is string => typeof value === 'string') : [];
  } catch {
    return [];
  }
}

function saveStrings(key: string, values: readonly string[]): void {
  try {
    getRecordStorageProvider().setItem(key, JSON.stringify(values));
  } catch {
    console.warn('保存に失敗しました');
  }
}

/** これまでの挑戦で読んだ調査記録の ID（職業に共通） */
export const loadKnownRecords = (): string[] =>
  [...new Set(loadStrings(STORAGE_KEYS.SURVEY_RECORDS))].filter(id => findSurveyRecord(id) !== undefined);

/** 読んだ調査記録を加えて保存する。途中で倒れても残るように、読むたびに呼ぶ */
export function addKnownRecord(id: string): void {
  const known = loadKnownRecords();
  if (!known.includes(id)) saveStrings(STORAGE_KEYS.SURVEY_RECORDS, [...known, id]);
}

/** もう見せた手がかりの ID */
export const loadSeenTips = (): string[] => loadStrings(STORAGE_KEYS.SEEN_TIPS);

export const saveSeenTips = (ids: readonly string[]): void => saveStrings(STORAGE_KEYS.SEEN_TIPS, ids);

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

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

const isGameRecord = (value: unknown): value is GameRecord =>
  isObject(value) && isCount(value.time) && Object.values<unknown>(Rating).includes(value.rating);

const isDeepestRecord = (value: unknown): value is DeepestRecord =>
  isObject(value) && isStageNumber(value.stage) && isCount(value.level) && isCount(value.killCount) &&
  typeof value.cleared === 'boolean';

/** 職業別の記録を読む。壊れた項目は無いものとして扱う */
function loadByClass<T>(key: string, isValid: (value: unknown) => value is T): Partial<Record<PlayerClassValue, T>> {
  try {
    const stored: unknown = JSON.parse(getRecordStorageProvider().getItem(key) ?? '{}');
    const records: Partial<Record<PlayerClassValue, T>> = {};
    if (!isObject(stored)) return records;
    for (const playerClass of Object.values(PlayerClass)) {
      const record = stored[playerClass];
      if (isValid(record)) records[playerClass] = record;
    }
    return records;
  } catch {
    console.warn('記録の読み込みに失敗しました');
    return {};
  }
}

/**
 * ベスト記録をローカルストレージから読み込む
 * @returns ベスト記録（存在しない場合は空オブジェクト）
 */
export function loadBestRecords(): BestRecords {
  return loadByClass(STORAGE_KEYS.BEST_RECORDS, isGameRecord);
}

/**
 * これまでより深く進んでいれば、最深到達の記録を保存する（途中で倒れた挑戦も含む）
 */
export function saveDeepestRecord(playerClass: PlayerClassValue, progress: Omit<DeepestRecord, 'date'>): void {
  const records = loadByClass(STORAGE_KEYS.DEEPEST_RECORDS, isDeepestRecord);
  const record: DeepestRecord = { ...progress, date: new Date(recordClockProvider.now()).toISOString() };
  if (!isDeeper(record, records[playerClass])) return;
  try {
    getRecordStorageProvider().setItem(
      STORAGE_KEYS.DEEPEST_RECORDS,
      JSON.stringify({ ...records, [playerClass]: record })
    );
  } catch {
    console.warn('最深到達の保存に失敗しました');
  }
}

/**
 * 職業ごとの最速タイムと最深到達を読む
 */
export function loadClassBests(): Record<PlayerClassValue, ClassBest> {
  const fastest = loadBestRecords();
  const deepest = loadByClass(STORAGE_KEYS.DEEPEST_RECORDS, isDeepestRecord);
  const bestOf = (playerClass: PlayerClassValue): ClassBest => {
    const record = fastest[playerClass];
    // 最深到達を保存する前に全ステージを突破していた人は、クリアの記録から補う
    const clearedAll = (record?.stagesCleared ?? 0) >= TOTAL_STAGES;
    return {
      fastest: record,
      deepest: clearedAll ? { stage: TOTAL_STAGES, cleared: true } : deepest[playerClass],
    };
  };
  return { [PlayerClass.WARRIOR]: bestOf(PlayerClass.WARRIOR), [PlayerClass.THIEF]: bestOf(PlayerClass.THIEF) };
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
  // 1ステージだけだった旧版の記録とはタイムを比べられないので、多く突破した方を優先する
  const stages = record.stagesCleared ?? 1;
  const bestStages = currentBest.stagesCleared ?? 1;
  if (stages !== bestStages) return stages > bestStages;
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
    // 旧版の記録は消さずに添えておく
    const isReplacingLegacy = record.stagesCleared !== undefined && currentBest?.stagesCleared === undefined;
    const legacy = isReplacingLegacy ? currentBest : currentBest?.legacy;
    const newRecords = {
      ...records,
      [record.playerClass]: legacy ? { ...record, legacy } : record,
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
