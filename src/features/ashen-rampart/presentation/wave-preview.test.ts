/**
 * 次ウェーブ予告の文字列組み立てのテスト
 */
import { nextWavePreview } from './wave-preview';
import { PLAINS_WAVES } from '../domain/combat/waves';
import { PLAINS_MAP } from '../domain/board/stage-map';
import { STAGES } from '../domain/expedition/stage-pool';
import type { StageDefinition } from '../domain/expedition/stage-definition';

const plainsLanes = PLAINS_MAP.laneNames;

const stageOf = (id: string): StageDefinition => {
  const found = STAGES.find((s) => s.id === id);
  if (!found) throw new Error(`ステージ ${id} が見つからない`);
  return found;
};

describe('nextWavePreview', () => {
  it('tick 0 では最初の次ウェーブ（北 雑兵2 / 南 俊足2）がレーン付きで予告される', () => {
    expect(nextWavePreview({ waves: PLAINS_WAVES, tick: 0 }, plainsLanes)).toBe('北 雑兵2 / 南 俊足2');
  });

  it('tick が進んでも次ウェーブ開始 tick を超えなければ予告は変わらない', () => {
    expect(nextWavePreview({ waves: PLAINS_WAVES, tick: 259 }, plainsLanes)).toBe('北 雑兵2 / 南 俊足2');
  });

  it('次ウェーブ開始 tick に到達すると、その次のウェーブへ予告が切り替わる（南レーンのみなら南だけ出す）', () => {
    expect(nextWavePreview({ waves: PLAINS_WAVES, tick: 260 }, plainsLanes)).toBe('南 群れ22');
  });

  it('同じレーンに複数エントリがあるウェーブは1つのレーン表記へ合流する', () => {
    // ウェーブ4: 北=重装+雑兵、南=鴉。北の2エントリが「北 重装4 雑兵4」に合流することを確認する
    // （体数は反復5 の較正で 2/2 → 4/4。waves.ts の docstring 参照）
    expect(nextWavePreview({ waves: PLAINS_WAVES, tick: 540 }, plainsLanes)).toBe('北 重装4 雑兵4 / 南 鴉13');
  });

  it('最終ウェーブ開始後は固定文言になる', () => {
    expect(nextWavePreview({ waves: PLAINS_WAVES, tick: 820 }, plainsLanes)).toBe('これが最後の波');
  });

  describe('レーン名はマップの laneNames から引く（段階3・設計書 §7）', () => {
    it('1レーンの隘路では「西」を出す', () => {
      const narrows = stageOf('narrows');
      expect(nextWavePreview({ waves: narrows.waves, tick: -1 }, narrows.map.laneNames)).toBe('西 雑兵2');
      expect(nextWavePreview({ waves: narrows.waves, tick: 0 }, narrows.map.laneNames)).toBe('西 雑兵3');
    });

    it('3レーンの城下では中のレーンの敵を「中」・南のレーンの敵を「南」で出す', () => {
      const castleTown = stageOf('castle-town');
      const lanes = castleTown.map.laneNames;
      expect(nextWavePreview({ waves: castleTown.waves, tick: -1 }, lanes)).toBe('北 俊足4 / 南 群れ10');
      expect(nextWavePreview({ waves: castleTown.waves, tick: 0 }, lanes)).toBe('北 鴉4 / 中 雑兵4');
      expect(nextWavePreview({ waves: castleTown.waves, tick: 140 }, lanes)).toBe(
        '北 鴉3 / 中 重装2 盾衛2'
      );
    });

    it('名前の無いレーン番号は「レーンn」で出す（マップと台本の食い違いでも落ちない）', () => {
      expect(nextWavePreview({ waves: PLAINS_WAVES, tick: 0 }, ['北'])).toBe('北 雑兵2 / レーン2 俊足2');
    });
  });
});
