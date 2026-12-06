/**
 * 次ウェーブの予告の行・ライフが減った理由の行のテスト
 *
 * 反復7 画面の寸法（設計書 §3.2）で状態帯を分けた。ライフ・危険・一時停止・シードは
 * 上の帯（BattleTopBand.test.tsx）へ、予告と理由は情報の列の行としてここに残す。
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import {
  WavePreviewLine,
  LifeLossReasonLine,
  DANGER_LIFE,
  STATUS_PREVIEW_ROW_PX,
  STATUS_REASON_ROW_PX,
} from './RunStatusBar';
import { createCombatState } from '../domain/combat/combat-state';
import { PLAINS_WAVES } from '../domain/combat/waves';
import { PLAINS_MAP } from '../domain/board/stage-map';
import { STAGES } from '../domain/expedition/stage-pool';
import { appliedValueOf } from './applied-css';

const state = createCombatState({ drawPile: [], hand: [], graveyard: [] }, PLAINS_WAVES);

describe('WavePreviewLine', () => {
  it('次ウェーブの構成がレーン付きで予告される（指摘1: 種類と数だけでは配分を事前に決められない）', () => {
    // 再較正後（2レーン化。反復5 時点の PLAINS_WAVES は 総HP 808・総体数 49）でも、
    // tick:100 時点の次ウェーブ（startTick:260＋カウントダウン90＝350）は
    // 北=雑兵2・南=俊足2 が正しい現物値。レーンが分かる形（北/南）で出ることを確認する
    render(<WavePreviewLine state={{ ...state, tick: 100 }} laneNames={PLAINS_MAP.laneNames} />);
    expect(screen.getByText(/次: 北 雑兵2 \/ 南 俊足2/)).toBeInTheDocument();
  });

  it('レーン名はマップから引く: 1レーンの隘路では「次: 西 …」と出る（段階3・設計書 §7）', () => {
    const narrows = STAGES.find((s) => s.id === 'narrows');
    if (!narrows) throw new Error('隘路が見つからない');
    const narrowsState = createCombatState({ drawPile: [], hand: [], graveyard: [] }, narrows.waves);
    render(<WavePreviewLine state={narrowsState} laneNames={narrows.map.laneNames} />);
    expect(screen.getByTestId('info-preview')).toHaveTextContent(/^次: 西 /);
  });

  it('2行ぶんの高さを予約し、はみ出す行は隠す（反復7 段階2・設計書 §4.0 a）', () => {
    render(<WavePreviewLine state={state} laneNames={PLAINS_MAP.laneNames} />);
    const line = screen.getByTestId('info-preview');
    expect(appliedValueOf(line, 'height')).toBe(`${STATUS_PREVIEW_ROW_PX}px`);
    expect(appliedValueOf(line, 'overflow')).toBe('hidden');
  });
});

describe('LifeLossReasonLine（反復5）', () => {
  // 理由の導出（溢れ／漏れ／両方同時／どちらも無し）は `lifeLossReason`
  // （life-loss-reason.test.ts）で検証済み。このコンポーネントは複数 tick
  // 保持された結果を props で受け取って描画するだけなので、ここでは
  // 「渡されたら出す」「渡されなければ出さない」の受け渡しだけを見る
  // （state.events からの自前導出は修正ラウンド1 で useAshenRampartGame へ移した。
  // 1 tick=100ms しか残らない events から直接描くと、実プレイで読めないため）。
  it('reason が渡されると表示される', () => {
    render(<LifeLossReasonLine reason="手札があふれました" />);
    expect(screen.getByTestId('life-loss-reason-slot')).toHaveTextContent('手札があふれました');
  });

  it('reason が無いときは理由を出さないが、欄は空でも同じ高さを占める', () => {
    render(<LifeLossReasonLine />);
    const slot = screen.getByTestId('life-loss-reason-slot');
    expect(slot).toBeEmptyDOMElement();
    expect(appliedValueOf(slot, 'height')).toBe(`${STATUS_REASON_ROW_PX}px`);
  });
});

describe('DANGER_LIFE', () => {
  it('ライフ3以下を危険とする（上の帯が使う）', () => {
    expect(DANGER_LIFE).toBe(3);
  });
});
