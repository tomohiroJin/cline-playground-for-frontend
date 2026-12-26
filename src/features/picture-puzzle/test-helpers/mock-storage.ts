/**
 * ストレージポートのモック実装
 *
 * テスト用のインメモリ実装。
 */
import { PuzzleRecord } from '../domain/types';
import { DailyRecord } from '../domain/daily/daily-record';
import { MedalRecord } from '../domain/puzzle/services/challenge-evaluator';
import {
  PuzzleRecordStorage,
  TotalClearsStorage,
  DailyRecordStorage,
  MedalStorage,
  buildRecordScore,
} from '../application/ports/storage-port';

/** パズル記録のインメモリ実装 */
export class MockPuzzleRecordStorage implements PuzzleRecordStorage {
  private records: PuzzleRecord[] = [];

  getAll(): PuzzleRecord[] {
    return [...this.records];
  }

  get(imageId: string, division: number): PuzzleRecord | undefined {
    return this.records.find(r => r.imageId === imageId && r.division === division);
  }

  save(record: PuzzleRecord): void {
    const index = this.records.findIndex(
      r => r.imageId === record.imageId && r.division === record.division
    );
    if (index >= 0) {
      this.records[index] = record;
    } else {
      this.records.push(record);
    }
  }

  recordScore = buildRecordScore(this);
}

/** 累計クリア数のインメモリ実装 */
export class MockTotalClearsStorage implements TotalClearsStorage {
  private count = 0;

  get(): number {
    return this.count;
  }

  increment(): number {
    return ++this.count;
  }
}

/** 「本日の一枚」記録のインメモリ実装 */
export class MockDailyRecordStorage implements DailyRecordStorage {
  private records: DailyRecord[] = [];

  getAll(): DailyRecord[] {
    return [...this.records];
  }

  save(record: DailyRecord): void {
    this.records = [...this.records.filter(r => r.date !== record.date), record];
  }
}

/** 鑑定メダルのインメモリ実装 */
export class MockMedalStorage implements MedalStorage {
  private medals: MedalRecord[] = [];

  getAll(): MedalRecord[] {
    return [...this.medals];
  }

  save(record: MedalRecord): void {
    this.medals = [
      ...this.medals.filter(r => r.imageId !== record.imageId || r.division !== record.division),
      record,
    ];
  }
}
