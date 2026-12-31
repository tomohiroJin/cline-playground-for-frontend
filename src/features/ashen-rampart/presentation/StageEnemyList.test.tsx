/**
 * このステージの敵の一覧のテスト（反復7 画面の寸法・設計書 §3.3）
 *
 * 凡例（EnemyLegend）のうちボタン以外の表明は、城下（6種）を描画してここへ移した。
 * 段階3（2026-12-06）で暫定ステージから本番の城下（castle-town）・隘路（narrows）に移した。
 */
import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { StageEnemyList, stageEnemyIdsOf, RANGE_NOTE, ARMOR_NOTE, HEAL_NOTE } from './StageEnemyList';
import { STAGES } from '../domain/expedition/stage-pool';
import { BUILDABLE_CARD_IDS, getCardDefinition } from '../domain/cards/card-pool';
import { ENEMY_IDS, getEnemySpec } from '../domain/combat/enemies';
import { appliedValueOf } from './applied-css';

const stage = (id: string) => {
  const found = STAGES.find((s) => s.id === id);
  if (!found) throw new Error(`ステージ ${id} が無い`);
  return found;
};

describe('このステージの敵（画面の寸法の設計書 §3.3）', () => {
  it('台本に出る種類だけを ENEMY_IDS の順で重複なく返す', () => {
    const ids = stageEnemyIdsOf(stage('castle-town').waves);
    expect(ids).toHaveLength(7);
    expect(ids).toEqual(ENEMY_IDS.filter((id) => ids.includes(id)));
  });

  it('出ない種類は一覧に出ない', () => {
    const waves = stage('narrows').waves;
    render(<StageEnemyList waves={waves} />);
    const list = screen.getByRole('list', { name: 'このステージの敵' });
    const shown = stageEnemyIdsOf(waves).map((id) => getEnemySpec(id).name);
    expect(within(list).getAllByRole('listitem')).toHaveLength(shown.length);
    ENEMY_IDS.filter((id) => !stageEnemyIdsOf(waves).includes(id)).forEach((id) => {
      // RegExp を組み立てると security/detect-non-literal-regexp に当たるので、関数で部分一致を見る
      expect(within(list).queryByText((content) => content.includes(getEnemySpec(id).name))).toBeNull();
    });
  });

  it('項目はボタンでない（押さなくても全部読める）', () => {
    render(<StageEnemyList waves={stage('castle-town').waves} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('注記は該当する能力の敵がいるときだけ出る', () => {
    const { rerender } = render(<StageEnemyList waves={stage('castle-town').waves} />);
    expect(screen.getByText(ARMOR_NOTE)).toBeInTheDocument();
    expect(screen.getByText(HEAL_NOTE)).toBeInTheDocument();
    rerender(<StageEnemyList waves={stage('narrows').waves} />);
    const t1 = stageEnemyIdsOf(stage('narrows').waves).map(getEnemySpec);
    expect(screen.queryByText(ARMOR_NOTE) !== null).toBe(t1.some((s) => Boolean(s.armor)));
    expect(screen.queryByText(HEAL_NOTE) !== null).toBe(t1.some((s) => Boolean(s.heal)));
    expect(screen.queryByText(RANGE_NOTE) !== null).toBe(t1.some((s) => s.attackRange > 0));
    // 層1 の隘路は雑兵・重装・俊足だけ。「出ない」側を空虚にしないため、装甲・回復の注記が無いことを明示する
    expect(screen.queryByText(ARMOR_NOTE) !== null).toBe(false);
    expect(screen.queryByText(HEAL_NOTE) !== null).toBe(false);
  });
});

describe('一覧の行の表記（凡例から移した表明・城下）', () => {
  const t3 = () => stage('castle-town').waves;
  const t3Ids = () => stageEnemyIdsOf(t3());

  it('各行にその敵の絵があり、clip-path の色見本は無い（盤面と同じ絵で結ぶ）', () => {
    render(<StageEnemyList waves={t3()} />);
    const rows = within(screen.getByRole('list', { name: 'このステージの敵' })).getAllByRole('listitem');
    expect(rows).toHaveLength(t3Ids().length);
    t3Ids().forEach((id, index) => {
      const row = rows[index]!;
      expect(row.querySelectorAll(`svg[data-art="${id}"]`)).toHaveLength(1);
      // SVG の要素は className が文字列でないので、styled-components の付く HTML 要素だけを見る
      row.querySelectorAll('*').forEach((el) => {
        if (el instanceof HTMLElement) expect(appliedValueOf(el, 'clip-path')).toBeUndefined();
      });
    });
  });

  it('飛行する敵には対処法が添えられる', () => {
    render(<StageEnemyList waves={t3()} />);
    expect(screen.getByText('鴉（飛行・対空の札だけ有効）')).toBeInTheDocument();
  });

  it('飛行に当たる札をすべて挙げる（弩砲だけが有効だと誤解させない。Issue #460）', () => {
    render(<StageEnemyList waves={t3()} />);
    const antiAirNames = BUILDABLE_CARD_IDS.map(getCardDefinition)
      .filter((card) => card.tower?.hitsFlying)
      .map((card) => card.name);
    // 空虚にしないため、弩砲のほかにもあることを先に表明する
    expect(antiAirNames.length).toBeGreaterThan(1);
    const note = screen.getByText(/^対空: /);
    antiAirNames.forEach((name) => expect(note).toHaveTextContent(name));
  });

  it('飛行する敵がいないステージでは、対空の注記を出さない', () => {
    render(<StageEnemyList waves={stage('narrows').waves} />);
    expect(screen.queryByText(/^対空: /)).not.toBeInTheDocument();
  });

  it('射程を持つ敵の数だけ「射程 」が出て、「射程 0」は出さない', () => {
    render(<StageEnemyList waves={t3()} />);
    const list = screen.getByRole('list', { name: 'このステージの敵' });
    const expected = t3Ids().filter((id) => getEnemySpec(id).attackRange > 0).length;
    expect(expected).toBeGreaterThan(0);
    expect(within(list).getAllByText(/射程 /)).toHaveLength(expected);
    // 射程0 の敵に「射程 0」と書くと、あたかも0マス届くように読める
    expect(screen.queryByText(/射程 0/)).not.toBeInTheDocument();
  });

  it('盾衛には装甲の値、癒し手には回復量・間隔・範囲を出す', () => {
    render(<StageEnemyList waves={t3()} />);
    expect(screen.getByText('装甲4')).toBeInTheDocument();
    expect(screen.getByText('回復3（4秒ごと・周囲1.5）')).toBeInTheDocument();
  });

  it('射程の注記は、守り手の札を選んでマスに乗せると知らせが出ることを説明する', () => {
    render(<StageEnemyList waves={t3()} />);
    expect(screen.getByText(RANGE_NOTE)).toBeInTheDocument();
    expect(RANGE_NOTE).toMatch(/守り手の札を選んでマスにマウスを乗せると、射程の届くマスでは知らせが出ます/);
  });
});
