/**
 * 台座の描画テスト
 *
 * 台座は「札の絵（個体）× サイズ（コスト）」を担う（見た目の作り直しの設計書 §6）。
 * 敵マーカーと混同しないよう pointer-events を持たず、セルのボタンが
 * クリックを受ける（UnitHpBar と同じ方針）。
 *
 * 見た目の検証は data 属性ではなく**実際に適用された CSS** で行う。
 * transient prop（`$...`）だけを差し替えた退行を検出するため。
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { UnitPlate } from './UnitPlate';
import { appliedCssUnderReducedMotionOf, appliedLengthOf, appliedValueOf } from './applied-css';
import { buildPlates, plateKeyOf } from './board-plates';
import type { PlateModel } from './board-plates';
import { getUnitVisual } from './unit-visual';
import { CARD_IDS } from '../domain/cards/card-pool';
import type { CombatState, PlacedEmber, PlacedUnit } from '../domain/combat/combat-state';
import { createCombatState } from '../domain/combat/combat-state';
import type { DeckState } from '../domain/cards/deck';
import { COLORS } from './theme';

/**
 * テスト用に必要な部分だけ持つ CombatState を組む
 *
 * 最小限の有効な DeckState で createCombatState を初期化し、
 * spread で overrides を適用する。これにより TypeScript は完全な
 * CombatState を保証し、as キャストを避けられる。
 */
const stateWith = (overrides: {
  units?: PlacedUnit[];
  embers?: PlacedEmber[];
  events?: CombatState['events'];
}): CombatState => {
  const emptyDeck: DeckState = { drawPile: [], hand: [], graveyard: [] };
  const base = createCombatState(emptyDeck, []);
  return {
    ...base,
    units: overrides.units ?? [],
    traps: [],
    reactors: [],
    embers: overrides.embers ?? [],
    events: overrides.events ?? [],
  };
};

const plateFor = (cardId: string, events: CombatState['events'] = []) =>
  buildPlates(
    stateWith({
      units: [{ cardId, pos: { x: 2, y: 3 }, hp: 8, maxHp: 8, cooldownLeft: 0 }],
      events,
    })
  )[0];

/** 燠火の台座モデルを cooldownLeft から作る（再点火の合図テスト用） */
const emberPlateFor = (cooldownLeft: number): PlateModel =>
  buildPlates(stateWith({ embers: [{ cardId: 'ember-blast', pos: { x: 3, y: 3 }, cooldownLeft }] }))[0];

/** この tick に0番の守り手が撃ったことにするイベント */
const shotEvent: CombatState['events'] = [
  { kind: 'shot', unitIndex: 0, targetId: 1, auraDamageBonus: 0, beyondBaseRange: false },
];

describe('UnitPlate', () => {
  it('個体を表す札の絵を描く', () => {
    render(<UnitPlate plate={plateFor('arrow-tower')} columns={9} rows={7} />);
    const arts = screen.getByTestId('unit-plate-2-3').querySelectorAll('svg[data-art="arrow-tower"]');
    expect(arts).toHaveLength(1);
  });

  it.each(CARD_IDS.map((id) => [id]))('%s の台座は札の絵1つで描かれ、漢字の文字は無い', (cardId) => {
    // 呪文・徴発は盤面に残らないが、UnitPlate は visual から描くだけなので
    // 14種すべてを手で組んだ PlateModel で確かめる
    const pos = { x: 2, y: 3 };
    const plate: PlateModel = {
      key: plateKeyOf(pos),
      cardId,
      pos,
      visual: getUnitVisual(cardId),
      statusNow: 0,
      statusMax: 0,
      statusLabel: '',
      statusKind: 'progress',
      isFiring: false,
      isReady: false,
    };
    render(<UnitPlate plate={plate} columns={9} rows={7} />);
    const el = screen.getByTestId('unit-plate-2-3');
    expect(el.querySelectorAll(`svg[data-art="${cardId}"]`)).toHaveLength(1);
    expect(el.querySelectorAll('svg[data-art]')).toHaveLength(1);
    expect(el.querySelector('svg[data-art]')).toHaveAttribute('data-mark', 'art');
    // 以前の漢字1字（弓・弩…）は描かない。漢字の文字そのものが無いことで確かめる
    expect(el.textContent ?? '').not.toMatch(/[\u4e00-\u9fff]/);
  });

  it('強化した札の台座には金の縁と星（upgrade-mark）が重なり、data-upgraded="true"・名前は「弩砲+」', () => {
    render(<UnitPlate plate={plateFor('ballista+')} columns={9} rows={7} />);
    const plate = screen.getByTestId('unit-plate-2-3');
    expect(plate).toHaveAttribute('data-upgraded', 'true');
    expect(plate.querySelector('[data-testid="upgrade-mark"]')).not.toBeNull();
    expect(plate.querySelector('svg[data-art="ballista+"]')).not.toBeNull();
    expect(screen.getByLabelText('攻撃塔 弩砲+')).toBeInTheDocument();
  });

  it('強化していない札の台座には印も data-upgraded も無い', () => {
    render(<UnitPlate plate={plateFor('ballista')} columns={9} rows={7} />);
    const plate = screen.getByTestId('unit-plate-2-3');
    expect(plate).not.toHaveAttribute('data-upgraded');
    expect(plate.querySelector('[data-testid="upgrade-mark"]')).toBeNull();
  });

  it('台座には影（drop-shadow）が付き、clip-path は掛からない（絵を切らない）', () => {
    render(<UnitPlate plate={plateFor('spike-trap')} columns={9} rows={7} />);
    const plate = screen.getByTestId('unit-plate-2-3');
    expect(appliedValueOf(plate, 'filter')).toContain('drop-shadow');
    expect(appliedValueOf(plate, 'clip-path')).toBeUndefined();
  });

  it('役割と個体名を aria-label に持つ', () => {
    render(<UnitPlate plate={plateFor('arrow-tower')} columns={9} rows={7} />);
    expect(screen.getByLabelText('攻撃塔 弓兵')).toBeInTheDocument();
  });

  it('石壁は横長プレートになる（実際に適用された幅と高さが異なる）', () => {
    render(<UnitPlate plate={plateFor('stone-wall')} columns={9} rows={7} />);
    const plate = screen.getByTestId('unit-plate-2-3');
    const width = appliedLengthOf(plate, 'width');
    const height = appliedLengthOf(plate, 'height');
    expect(width).toBeDefined();
    expect(height).toBeDefined();
    expect(width!).toBeGreaterThan(height!);
  });

  it('攻撃塔以外は data-role で区別できる', () => {
    render(<UnitPlate plate={plateFor('beacon')} columns={9} rows={7} />);
    expect(screen.getByTestId('unit-plate-2-3')).toHaveAttribute('data-role', 'support');
  });

  it('配置時にポップインアニメーションが出力される', () => {
    // popIn キーフレームには scale(0.7) と scale(1) の状態遷移が含まれる。
    // styled-components が出力する CSS に popIn の固有値が含まれることで、
    // ポップインアニメーション実装の有無を検証する。
    render(<UnitPlate plate={plateFor('arrow-tower')} columns={9} rows={7} />);
    const styles = Array.from(document.querySelectorAll('style'))
      .map((el) => el.textContent ?? '')
      .join('');
    expect(styles).toContain('scale(0.7)');
    expect(appliedValueOf(screen.getByTestId('unit-plate-2-3'), 'animation')).toBeDefined();
  });

  it('撃った tick の台座には脈動が足され、ポップインの名前は消えない', () => {
    // UnitPlate.tsx の【重要】コメントが守っている不変条件。$firing 分岐から
    // popIn を外すと animation-name がリストから一度消えるため、$firing が
    // false へ戻るたびにポップインが再生し直される（撃つたびに現れ直す）。
    // モデル側（board-plates）は検証済みだが、DOM に届いていることは
    // 誰も見ていなかった（最終レビュー指摘H-4）。
    const { unmount } = render(<UnitPlate plate={plateFor('arrow-tower')} columns={9} rows={7} />);
    const idleAnimation = appliedValueOf(screen.getByTestId('unit-plate-2-3'), 'animation');
    expect(idleAnimation).toBeDefined();
    const popInName = idleAnimation!.trim().split(' ')[0]!;
    unmount();

    render(<UnitPlate plate={plateFor('arrow-tower', shotEvent)} columns={9} rows={7} />);
    const firingAnimation = appliedValueOf(screen.getByTestId('unit-plate-2-3'), 'animation');
    expect(firingAnimation).toBeDefined();
    // 脈動が足されている（何も変わらないなら検証の意味が無い）
    expect(firingAnimation).not.toBe(idleAnimation);
    // かつ popIn の名前はリストの先頭に残り続けている
    expect(firingAnimation!.trim().startsWith(popInName)).toBe(true);
  });

  it('動きを減らす設定では脈動もポップインも止まる', () => {
    // 「CSS に prefers-reduced-motion という文字列がある」だけでは、
    // ブロックの中身を animation-play-state: running; に変えても通ってしまう
    // （最終レビュー指摘H-3）。台座のクラスに対して何が指定されているかを見る。
    render(<UnitPlate plate={plateFor('arrow-tower', shotEvent)} columns={9} rows={7} />);
    const reduced = appliedCssUnderReducedMotionOf(screen.getByTestId('unit-plate-2-3'));
    expect(reduced).toContain('animation:none');
  });

  describe('再点火可能な合図（isReady）', () => {
    // 手札もマナも尽きた終盤、プレイヤーがまだ操作できる唯一のものが燠火。
    // 見落とすとランを失うため、合図がここで壊れていないかを
    // 実際に適用された CSS で検証する。文字が無くなったので、絵の周りに
    // 好機色の光（drop-shadow）を足して示す（見た目の作り直しの計画 Task 3）。

    it('再点火可能な燠は data-ready="true" で、好機色の光が filter に足される', () => {
      // これを壊す一行変更の例: `$ready` を参照する条件式を常に false にすること。
      render(<UnitPlate plate={emberPlateFor(0)} columns={9} rows={7} />);
      const plate = screen.getByTestId('unit-plate-3-3');
      expect(plate).toHaveAttribute('data-ready', 'true');
      expect(appliedValueOf(plate, 'filter')).toContain(COLORS.opportunity);
    });

    it('再点火待ちの燠には好機色の光が無い', () => {
      // これを壊す一行変更の例: $ready の判定を常に true にすること。
      render(<UnitPlate plate={emberPlateFor(5)} columns={9} rows={7} />);
      const plate = screen.getByTestId('unit-plate-3-3');
      expect(plate).not.toHaveAttribute('data-ready', 'true');
      expect(appliedValueOf(plate, 'filter')).not.toContain(COLORS.opportunity);
      // 影そのものは残る
      expect(appliedValueOf(plate, 'filter')).toContain('drop-shadow');
    });
  });
});
