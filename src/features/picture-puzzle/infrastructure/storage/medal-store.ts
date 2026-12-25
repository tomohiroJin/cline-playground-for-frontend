/**
 * 鑑定メダルストア — MedalStorage ポートの localStorage 実装
 */
import { MedalRecord } from '../../domain/puzzle/services/challenge-evaluator';
import { MedalStorage } from '../../application/ports/storage-port';
import { readLocalStorage, writeLocalStorage } from './local-storage-adapter';

const MEDALS_KEY = 'puzzle_medals';

const isMedalRecord = (value: unknown): value is MedalRecord => {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Partial<Record<keyof MedalRecord, unknown>>;
  return (
    typeof r.imageId === 'string' &&
    Number.isFinite(r.division) &&
    (r.medal === 'gold' || r.medal === 'silver' || r.medal === 'bronze')
  );
};

/** localStorage ベースの鑑定メダルストレージ */
export class LocalMedalStorage implements MedalStorage {
  getAll(): MedalRecord[] {
    return readLocalStorage<unknown[]>(MEDALS_KEY, []).filter(isMedalRecord);
  }

  save(record: MedalRecord): void {
    const others = this.getAll().filter(
      r => r.imageId !== record.imageId || r.division !== record.division
    );
    writeLocalStorage(MEDALS_KEY, [...others, record]);
  }
}
