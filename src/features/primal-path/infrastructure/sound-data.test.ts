/**
 * sound-data のテスト
 */
import { BGM_PATTERNS, SFX_DEFS, VOLUME_KEY } from './sound-data';
import type { BgmType } from './sound-data';
import type { SfxType } from '../domain/types/common';

describe('BGM_PATTERNS 定数', () => {
  const BGM_TYPES: BgmType[] = ['title', 'grassland', 'glacier', 'volcano'];

  it('4種類のBGMパターンが定義されている', () => {
    expect(Object.keys(BGM_PATTERNS)).toHaveLength(4);
  });

  it.each(BGM_TYPES)('"%s" パターンが存在する', (type) => {
    expect(BGM_PATTERNS[type]).toBeDefined();
  });

  it.each(BGM_TYPES)('"%s" パターンに必要なプロパティがある', (type) => {
    const pattern = BGM_PATTERNS[type];
    // 周波数配列
    expect(Array.isArray(pattern.notes)).toBe(true);
    expect(pattern.notes.length).toBeGreaterThan(0);
    // テンポ（ms）
    expect(typeof pattern.tempo).toBe('number');
    expect(pattern.tempo).toBeGreaterThan(0);
    // 波形タイプ
    expect(['sine', 'square', 'triangle', 'sawtooth']).toContain(pattern.wave);
    // 音量
    expect(typeof pattern.gain).toBe('number');
    expect(pattern.gain).toBeGreaterThan(0);
    expect(pattern.gain).toBeLessThanOrEqual(1);
  });

  it('バイオームごとに異なる周波数パターンを持つ', () => {
    const grassNotes = BGM_PATTERNS.grassland.notes;
    const glacierNotes = BGM_PATTERNS.glacier.notes;
    const volcanoNotes = BGM_PATTERNS.volcano.notes;

    // 少なくとも1つのバイオームで異なるノートがある
    const notesEqual = (a: readonly number[], b: readonly number[]) =>
      a.length === b.length && a.every((v, i) => v === b[i]);

    const allSame = notesEqual(grassNotes, glacierNotes) && notesEqual(glacierNotes, volcanoNotes);
    expect(allSame).toBe(false);
  });
});

describe('SFX_DEFS 定数', () => {
  const EXPECTED_SFX: SfxType[] = [
    'hit', 'crit', 'kill', 'heal', 'evo', 'death', 'click', 'boss',
    'win', 'skFire', 'skHeal', 'skRage', 'skShield', 'synergy', 'event', 'achv',
    'plDmg', 'allyJoin', 'civUp', 'envDmg',
  ];

  it('20種類のSFXが定義されている（目標15種以上）', () => {
    expect(Object.keys(SFX_DEFS).length).toBeGreaterThanOrEqual(15);
    expect(Object.keys(SFX_DEFS)).toHaveLength(20);
  });

  it.each(EXPECTED_SFX)('"%s" SFX が定義されている', (type) => {
    expect(SFX_DEFS[type]).toBeDefined();
  });

  it.each(EXPECTED_SFX)('"%s" SFX に必要なプロパティがある', (type) => {
    const def = SFX_DEFS[type];
    // 周波数配列
    expect(Array.isArray(def.f)).toBe(true);
    expect(def.f.length).toBeGreaterThan(0);
    expect(def.f.every(freq => freq > 0)).toBe(true);
    // 周波数段階時間
    expect(def.fd).toBeGreaterThan(0);
    // ゲイン
    expect(def.g).toBeGreaterThan(0);
    expect(def.g).toBeLessThanOrEqual(1);
    // ゲイン減衰時間
    expect(def.gd).toBeGreaterThan(0);
    // 波形タイプ
    expect(['sine', 'square', 'triangle', 'sawtooth']).toContain(def.w);
  });

  it('ゲイン減衰時間は周波数段階時間より長い', () => {
    for (const [_key, def] of Object.entries(SFX_DEFS)) {
      expect(def.gd).toBeGreaterThanOrEqual(def.fd);
    }
  });
});

describe('BGM_PATTERNS', () => {
  it('タイトルと各バイオームのBGMが定義されている', () => {
    expect(BGM_PATTERNS).toHaveProperty('title');
    expect(BGM_PATTERNS).toHaveProperty('grassland');
    expect(BGM_PATTERNS).toHaveProperty('glacier');
    expect(BGM_PATTERNS).toHaveProperty('volcano');
  });

  it('各BGMにnotes, tempo, wave, gainが揃っている', () => {
    Object.values(BGM_PATTERNS).forEach(p => {
      expect(p).toHaveProperty('notes');
      expect(p).toHaveProperty('tempo');
      expect(p).toHaveProperty('wave');
      expect(p).toHaveProperty('gain');
    });
  });
});

describe('VOLUME_KEY', () => {
  it('音量キーが文字列として定義されている', () => {
    expect(typeof VOLUME_KEY).toBe('string');
  });
});

describe('SFX_DEFS（SFX定義）', () => {
  it('主要なSFXが定義されている', () => {
    expect(SFX_DEFS).toHaveProperty('hit');
    expect(SFX_DEFS).toHaveProperty('crit');
    expect(SFX_DEFS).toHaveProperty('kill');
    expect(SFX_DEFS).toHaveProperty('heal');
  });
});
