/**
 * 行動ログ localStorage アダプタのテスト
 *
 * 追記・エクスポート・破損データのフォールバック・書き込み失敗の握り潰しを検証する。
 */
import { LocalStoragePlayLog, PLAY_LOG_STORAGE_KEY } from './local-storage-play-log';
import { CURRENT_ITERATION } from '../../application/ports/play-log-port';
import type { PlayLogEventBody } from '../../application/ports/play-log-port';

const runStarted: PlayLogEventBody = {
  kind: 'run_started',
  runId: 'r1',
  iteration: 1,
  seed: 1,
  deckCards: ['arrow-tower'],
};

describe('LocalStoragePlayLog', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

  it('record した イベントが exportAll で at 付きで取り出せる', () => {
    const log = new LocalStoragePlayLog();
    log.record(runStarted);
    const exported = log.exportAll();
    expect(exported.version).toBe(10);
    expect(exported.events).toHaveLength(1);
    expect(exported.events[0]).toMatchObject(runStarted);
    expect(typeof exported.events[0].at).toBe('number');
  });

  it('record は localStorage に永続化する（別インスタンスから読める）', () => {
    new LocalStoragePlayLog().record(runStarted);
    const exported = new LocalStoragePlayLog().exportAll();
    expect(exported.events).toHaveLength(1);
  });

  it('複数イベントは記録順に追記される', () => {
    const log = new LocalStoragePlayLog();
    log.record(runStarted);
    log.record({ kind: 'card_drawn', runId: 'r1', cardId: 'arrow-tower', tick: 10 });
    expect(log.exportAll().events.map((e) => e.kind)).toEqual(['run_started', 'card_drawn']);
  });

  it('破損データが保存されている場合は空ログにフォールバックする', () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
    localStorage.setItem(PLAY_LOG_STORAGE_KEY, 'broken-json');
    expect(new LocalStoragePlayLog().exportAll()).toEqual({ version: 10, events: [] });
    expect(consoleSpy).toHaveBeenCalled();
  });

  it('version が数値でない場合は空ログにフォールバックする', () => {
    localStorage.setItem(
      PLAY_LOG_STORAGE_KEY,
      JSON.stringify({ version: '1', events: [runStarted] })
    );
    expect(new LocalStoragePlayLog().exportAll()).toEqual({ version: 10, events: [] });
  });

  it('書き込みに失敗してもエラーを投げない', () => {
    jest.spyOn(console, 'error').mockImplementation();
    jest.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new Error('quota exceeded');
    });
    expect(() => new LocalStoragePlayLog().record(runStarted)).not.toThrow();
  });

  it('スキーマは v10 で、キーも v10 になる（反復8・ステージの型を記録する）', () => {
    const log = new LocalStoragePlayLog();
    log.record({ kind: 'run_note', runId: 'r1', text: 'テスト' });
    expect(PLAY_LOG_STORAGE_KEY).toBe('ashen-rampart:play-log-v10');
    expect(log.exportAll().version).toBe(10);
  });

  it('v4 のキーに残っていた旧データは読みに行かず、v10 は空から始まって壊れない', () => {
    // v4 時代のキー名を直書きする（PLAY_LOG_STORAGE_KEY は既に v10 を指すため、
    // 旧データを再現するには文字列で直接書く必要がある）
    localStorage.setItem('ashen-rampart:play-log-v4', JSON.stringify({ version: 4, events: [runStarted] }));
    const log = new LocalStoragePlayLog();
    // v10 キーには何もないため、v4 の内容とは無関係に空ログから始まる
    expect(log.exportAll()).toEqual({ version: 10, events: [] });
    log.record(runStarted);
    expect(log.exportAll().events).toHaveLength(1);
    // v4 のキーは触れられず、そのまま残っている（移行処理は無いため）
    expect(localStorage.getItem('ashen-rampart:play-log-v4')).not.toBeNull();
  });

  describe('スキーマ v10（反復8・ステージの型を記録する）', () => {
    it('保存キーとスキーマ版が両方 v10 になっている', () => {
      const log = new LocalStoragePlayLog();
      log.record({ kind: 'run_note', runId: 'r1', text: 'x' });
      expect(localStorage.getItem('ashen-rampart:play-log-v10')).not.toBeNull();
      expect(log.exportAll().version).toBe(10);
    });

    it('旧スキーマ（v4）のキーは読まない', () => {
      localStorage.setItem(
        'ashen-rampart:play-log-v4',
        JSON.stringify({ version: 4, events: [{ kind: 'run_note' }] })
      );
      expect(new LocalStoragePlayLog().exportAll().events).toEqual([]);
    });

    it.each([
      // 段階1 の試遊ログ。expedition_abandoned も duringCardSelection も持たない
      ['v6', 6],
      // 獲得を札の追加として記録した card_acquired のログ。強化の card_upgraded と混ざると
      // 判定項目2a の集計が「強化した札」と「足した札」を区別できなくなる
      ['v7', 7],
      // 暫定ステージ（prov-t*。すべて平原）を遊んだログ。判定項目3 の再演ペアはステージの id で
      // 組むので、本番6ステージのログと混ぜない（段階3 の設計書 §7.1）
      ['v8', 8],
      // ステージの型（stageTempos）を持たない v9 のログ。反復8 の判定で混ぜない
      ['v9', 9],
    ])('古いキー（%s）は読まず、消しもしない', (suffix, version) => {
      const oldKey = `ashen-rampart:play-log-${suffix}`;
      localStorage.setItem(
        oldKey,
        JSON.stringify({ version, events: [{ kind: 'run_note', runId: 'old', text: 'x', at: 0 }] })
      );
      const log = new LocalStoragePlayLog();
      expect(log.exportAll()).toEqual({ version: 10, events: [] });
      log.record({ kind: 'run_note', runId: 'r1', text: 'y' });
      expect(localStorage.getItem(oldKey)).not.toBeNull();
    });

    it('CURRENT_ITERATION は 8（反復8）', () => {
      expect(CURRENT_ITERATION).toBe(8);
    });
  });
});
