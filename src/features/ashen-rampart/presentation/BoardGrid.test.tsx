/**
 * 盤面のテスト
 *
 * 「情報が存在する」ではなく「レンダリングされ操作できる」ことを確認する
 * （S1 の教訓: aria-label だけを見るテストは描画の潰れを検出できなかった）。
 */
import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { BoardGrid, MAX_CELL_MARKS, REACH_HINT_TEXT } from './BoardGrid';
import { getUnitVisual, roleLabelOf } from './unit-visual';
import { buildPlates } from './board-plates';
import { PLAINS_MAP, allPathCells, coveredPathCells, laneOf } from '../domain/board/stage-map';
import { createCombatState } from '../domain/combat/combat-state';
import { PLAINS_WAVES } from '../domain/combat/waves';
import { CASTLE_TOWN_MAP } from '../domain/board/stage-maps';
import { createDeck } from '../domain/cards/deck';
import { appliedCssOf, appliedLengthOf, appliedValueOf } from './applied-css';
import { BLOCKED_HATCH_ANGLE_DEG, BLOCKED_SHADE_COLOR, BOARD_COLORS } from './board-colors';
import { COLORS } from './theme';

const emptyState = createCombatState({ drawPile: [], hand: [], graveyard: [] }, PLAINS_WAVES);

const defaultProps = {
  map: PLAINS_MAP,
  state: emptyState,
  placeableCells: [],
  effects: [],
  onCellClick: jest.fn(),
};

describe('BoardGrid', () => {
  it('経路と設置スロットが読み取れるラベルを持つ', () => {
    render(
      <BoardGrid
        map={PLAINS_MAP}
        state={emptyState}
        placeableCells={[]}
        effects={[]}
        onCellClick={jest.fn()}
      />
    );
    expect(screen.getByRole('button', { name: /0,2 経路/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /1,1 経路外/ })).toBeInTheDocument();
  });

  it('高台と滞留が示される', () => {
    render(
      <BoardGrid
        map={PLAINS_MAP}
        state={emptyState}
        placeableCells={[]}
        effects={[]}
        onCellClick={jest.fn()}
      />
    );
    expect(screen.getByRole('button', { name: /2,3 経路外 高台/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /4,5 経路 滞留/ })).toBeInTheDocument();
  });

  it('配置可能なマスだけが「ここに置ける」と示される', () => {
    render(
      <BoardGrid
        map={PLAINS_MAP}
        state={emptyState}
        placeableCells={[{ x: 1, y: 1 }]}
        effects={[]}
        onCellClick={jest.fn()}
      />
    );
    expect(screen.getByRole('button', { name: /1,1 経路外 ここに置ける/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /2,1 経路外 ここに置ける/ })).toBeNull();
  });

  it('セルをクリックすると座標が渡る', () => {
    const onCellClick = jest.fn();
    render(
      <BoardGrid
        map={PLAINS_MAP}
        state={emptyState}
        placeableCells={[{ x: 1, y: 1 }]}
        effects={[]}
        onCellClick={onCellClick}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /1,1 経路外 ここに置ける/ }));
    expect(onCellClick).toHaveBeenCalledWith({ x: 1, y: 1 });
  });

  it('設置済みのマスは役割と個体名を aria-label に持つ', () => {
    const withUnit = {
      ...emptyState,
      units: [{ cardId: 'arrow-tower', pos: { x: 1, y: 1 }, hp: 8, maxHp: 8, cooldownLeft: 0 }],
    };
    render(
      <BoardGrid
        map={PLAINS_MAP}
        state={withUnit}
        placeableCells={[]}
        effects={[]}
        onCellClick={jest.fn()}
      />
    );
    expect(screen.getByRole('button', { name: /1,1 経路外 攻撃塔 弓兵/ })).toBeInTheDocument();
  });

  it('設置済みのセルではレーン印と進行方向の矢印を隠す（情報量の上限）', () => {
    // レーン印・矢印はどちらも経路セル限定の表示。(1,1) は PLAINS_MAP では
    // 経路外（y=1 に経路は無い）のため検証にならず、実際に北レーンが通る
    // (1,2) に守り手を置いて確かめる。
    const withUnit = {
      ...emptyState,
      units: [{ cardId: 'arrow-tower', pos: { x: 1, y: 2 }, hp: 8, maxHp: 8, cooldownLeft: 0 }],
    };
    render(<BoardGrid {...defaultProps} state={withUnit} />);
    const cell = screen.getByTestId('cell-1-2');
    expect(cell.querySelectorAll('[data-mark="lane"]')).toHaveLength(0);
    expect(cell.querySelectorAll('[data-mark="arrow"]')).toHaveLength(0);
  });

  it('設置済みセルに常時描く印は MAX_CELL_MARKS 以下である', () => {
    const withUnit = {
      ...emptyState,
      units: [{ cardId: 'arrow-tower', pos: { x: 1, y: 2 }, hp: 8, maxHp: 8, cooldownLeft: 0 }],
    };
    render(<BoardGrid {...defaultProps} state={withUnit} />);
    // 1マスあたりの印を数える。台座は札の絵（data-mark="art"）1つ、
    // 状態バーが1つで、ちょうど 2（見た目の作り直しで形と文字が絵1つになった）。
    // MAX_CELL_MARKS は 3 のまま。レーン印と矢印の抑制が外れると 2 + 2 = 4 で上限を超える。
    screen.getAllByTestId(/^unit-plate-/).forEach((plate) => {
      const pos = plate.getAttribute('data-testid')!.replace('unit-plate-', '');
      const [x, y] = pos.split('-');
      const cell = screen.getByTestId(`cell-${x}-${y}`);
      const markCount =
        plate.querySelectorAll('[data-mark]').length +
        (screen.queryByTestId(`unit-status-${pos}`) ? 1 : 0) +
        cell.querySelectorAll('[data-mark]').length;
      // 数え漏らしで緩く通らないよう、ちょうどの値も確認する
      expect(markCount).toBe(2);
      expect(markCount).toBeLessThanOrEqual(MAX_CELL_MARKS);
    });
  });

  it('設置物のないセルではレーン印と矢印が残る（抑制は設置済みセル限定）', () => {
    // 上の検証が「常に data-mark が0」で通ってしまわないことの担保。
    // ブリーフは cell-2-1 を想定していたが、(2,1) も経路外のため印が出ない。
    // 経路上で設置物のない (2,2) を選ぶ。
    render(<BoardGrid {...defaultProps} />);
    const emptyPathCell = screen.getByTestId('cell-2-2');
    expect(emptyPathCell.querySelectorAll('[data-mark]').length).toBeGreaterThan(0);
  });

  it('敵は種別と体数が読めるマーカーとして描画される', () => {
    const withEnemies = {
      ...emptyState,
      enemies: [
        { id: 1, enemyId: 'swarm', hp: 8, maxHp: 8, progress: 1, spawnTick: 0, laneIndex: 0, alive: true, leaked: false, groundedUntilTick: 0 },
        { id: 2, enemyId: 'swarm', hp: 8, maxHp: 8, progress: 1.2, spawnTick: 0, laneIndex: 0, alive: true, leaked: false, groundedUntilTick: 0 },
      ],
    };
    render(
      <BoardGrid
        map={PLAINS_MAP}
        state={withEnemies}
        placeableCells={[]}
        effects={[]}
        onCellClick={jest.fn()}
      />
    );
    expect(screen.getByRole('img', { name: '群れ 2体' })).toBeInTheDocument();
  });

  it('エフェクトが盤面に描画される', () => {
    const effects = [
      {
        kind: 'shot' as const,
        id: 'a',
        from: { x: 1, y: 2 },
        to: { x: 1, y: 3 },
        untilTick: 10,
        wide: false,
        dashed: false,
      },
    ];
    const { container } = render(
      <BoardGrid
        map={PLAINS_MAP}
        state={createCombatState(createDeck(['reactor'], () => 0), PLAINS_WAVES)}
        placeableCells={[]}
        effects={effects}
        onCellClick={() => undefined}
      />
    );
    expect(container.querySelectorAll('[data-effect="shot"]')).toHaveLength(1);
  });

  it('経路外のマスはすべて経路外と読める（設置スロットの制約は反復3で廃止）', () => {
    render(
      <BoardGrid
        map={PLAINS_MAP}
        state={createCombatState(createDeck(['reactor'], () => 0), PLAINS_WAVES)}
        placeableCells={[]}
        effects={[]}
        onCellClick={() => undefined}
      />
    );
    // (0,0) はかつて設置スロットの制約（経路から距離1.5以内）で「城壁の外」だったが、
    // buildSlots 廃止により経路外は一律「経路外」になった
    expect(screen.getByLabelText(/^0,0 経路外/)).toBeInTheDocument();
  });
});

describe('2レーンの盤面', () => {
  it('両レーンの経路セルが経路として描かれる', () => {
    render(<BoardGrid {...defaultProps} />);
    allPathCells(PLAINS_MAP).forEach((c) => {
      expect(screen.getByTestId(`cell-${c.x}-${c.y}`)).toHaveAttribute('data-path', 'true');
    });
  });

  it('中央列は経路として描かれない（射手を置く場所）', () => {
    render(<BoardGrid {...defaultProps} />);
    expect(screen.getByTestId('cell-4-3')).toHaveAttribute('data-path', 'false');
  });

  it('レーンごとに区別できる属性を持つ（色だけに依存しない）', () => {
    render(<BoardGrid {...defaultProps} />);
    const north = laneOf(PLAINS_MAP, 0)[1]!;
    const south = laneOf(PLAINS_MAP, 1)[1]!;
    const northCell = screen.getByTestId(`cell-${north.x}-${north.y}`);
    const southCell = screen.getByTestId(`cell-${south.x}-${south.y}`);
    expect(northCell.getAttribute('data-lane')).not.toBe(southCell.getAttribute('data-lane'));
  });

  it('守り手の状態バーが表示される', () => {
    // 旧 UnitHpBar（unit-hp-x-y）は台座レイヤの PlacedStatusBar（unit-status-x-y）に
    // 置き換わった（Task 4・5）
    const units = [{ cardId: 'stone-wall', pos: { x: 3, y: 2 }, hp: 30, maxHp: 60, cooldownLeft: 0 }];
    render(<BoardGrid {...defaultProps} state={{ ...emptyState, units }} />);
    const bar = screen.getByTestId('unit-status-3-2');
    expect(bar).toHaveAttribute('role', 'progressbar');
    expect(bar).toHaveAttribute('aria-valuenow', '30');
    expect(bar).toHaveAttribute('aria-valuemax', '60');
  });
});

describe('3レーンの印（段階3・設計書 §7 / §7.1）', () => {
  it('城下ではレーン0・1・2の道のマスの印が丸・四角・三角になる', () => {
    render(<BoardGrid {...defaultProps} map={CASTLE_TOWN_MAP} />);
    const expected = ['circle', 'square', 'triangle'];
    expected.forEach((shape, laneIndex) => {
      const cell = laneOf(CASTLE_TOWN_MAP, laneIndex)[1]!;
      const mark = screen.getByTestId(`cell-${cell.x}-${cell.y}`).querySelector('[data-mark="lane"]');
      expect(mark).not.toBeNull();
      expect(mark).toHaveAttribute('data-shape', shape);
    });
  });

  it('三角は clip-path で切り抜く', () => {
    render(<BoardGrid {...defaultProps} map={CASTLE_TOWN_MAP} />);
    const cell = laneOf(CASTLE_TOWN_MAP, 2)[1]!;
    const mark = screen.getByTestId(`cell-${cell.x}-${cell.y}`).querySelector('[data-mark="lane"]');
    expect(appliedValueOf(mark as HTMLElement, 'clip-path')).toBe('polygon(50% 0, 100% 100%, 0 100%)');
  });

  it('レーンの偶奇で印を決める式（laneIndex % 2）がソースに残っていない', () => {
    const source = fs.readFileSync(path.join(__dirname, 'BoardGrid.tsx'), 'utf-8');
    expect(source).not.toMatch(/laneIndex % 2/);
  });
});

describe('道と置ける場所の見分け（反復7 段階2・設計書 §4.0 b）', () => {
  it('地面の SVG（board-terrain）が盤面の最初の子に敷かれる', () => {
    render(<BoardGrid {...defaultProps} />);
    const terrain = screen.getByTestId('board-terrain');

    expect(terrain.parentElement?.firstElementChild).toBe(terrain);
    expect(terrain.parentElement).toBe(screen.getByTestId('cell-0-0').parentElement);
  });

  it('経路のセルも経路外のセルも背景は透明（下の地面の SVG を見せる。実際に効いている CSS を読む）', () => {
    render(<BoardGrid {...defaultProps} />);

    expect(appliedValueOf(screen.getByTestId('cell-0-2'), 'background')).toBe('transparent');
    expect(appliedValueOf(screen.getByTestId('cell-1-1'), 'background')).toBe('transparent');
  });

  it('セルの枠線は経路でも経路外でも薄い黒の 1px', () => {
    render(<BoardGrid {...defaultProps} />);

    expect(appliedValueOf(screen.getByTestId('cell-0-2'), 'border')).toBe('1px solid rgba(0,0,0,0.18)');
    expect(appliedValueOf(screen.getByTestId('cell-1-1'), 'border')).toBe('1px solid rgba(0,0,0,0.18)');
  });

  it('レーン印と進行方向の矢印は暗い色（dominant）で描く（明るい道の上で読める）', () => {
    render(<BoardGrid {...defaultProps} />);
    const pathCell = screen.getByTestId('cell-0-2');
    const lane = pathCell.querySelector('[data-mark="lane"]');
    const arrow = pathCell.querySelector('[data-mark="arrow"]');

    expect(lane).not.toBeNull();
    expect(arrow).not.toBeNull();
    expect(appliedValueOf(lane as HTMLElement, 'background')).toBe(COLORS.dominant);
    expect(appliedValueOf(arrow as HTMLElement, 'color')).toBe(COLORS.dominant);
  });

  it('敵マーカーは背景色で縁取られる（明るい経路の上でも輪郭が溶けない）', () => {
    const withEnemy = {
      ...emptyState,
      enemies: [
        { id: 1, enemyId: 'brute', hp: 60, maxHp: 60, progress: 1, spawnTick: 0, laneIndex: 0, alive: true, leaked: false, groundedUntilTick: 0 },
      ],
    };
    render(<BoardGrid {...defaultProps} state={withEnemy} />);

    expect(appliedValueOf(screen.getByRole('img', { name: '重装' }), 'filter')).toContain(COLORS.dominant);
  });
});

describe('敵の射程の色調（反復7 段階2・設計書 §4.3 #5 → 画面の寸法 §3.5.2）', () => {
  it('射程内の経路外セルは斜線を描かず（透明で地面のまま）、読み上げには「敵の射程内」が残る', () => {
    render(
      <BoardGrid {...defaultProps} placeableCells={[{ x: 1, y: 1 }]} reachHintCells={[{ x: 1, y: 1 }]} />
    );
    const cell = screen.getByTestId('cell-1-1');

    expect(cell).toHaveAttribute('data-threatened', 'true');
    expect(cell).toHaveAccessibleName(/1,1 経路外 ここに置ける 敵の射程内/);
    const background = (appliedValueOf(cell, 'background') ?? '').trim().toLowerCase();
    expect(background).toBe('transparent');
    expect(background).not.toContain('repeating-linear-gradient');
  });

  it('射程外のセルと経路セルは「敵の射程内」と読まれない', () => {
    // cell-0-2 は経路セル（PLAINS_MAP の北レーン起点）。reachHintCells に含めても、
    // 経路は「置いて塞ぐ場所」なので射程の警告の対象外にする（BoardGrid.tsx の !isPath 節）
    render(<BoardGrid {...defaultProps} reachHintCells={[{ x: 0, y: 2 }]} />);

    expect(screen.getByTestId('cell-1-1')).toHaveAttribute('data-threatened', 'false');
    const pathCell = screen.getByTestId('cell-0-2');
    expect(appliedValueOf(pathCell, 'background')).toBe('transparent');
    expect(pathCell).toHaveAttribute('data-threatened', 'false');
    expect(pathCell).not.toHaveAccessibleName(/敵の射程内/);
  });
});

describe('乗せたマスの影と射程の知らせ（§3.5.2）', () => {
  const fort = { x: 8, y: 3 };
  const ghostProps = {
    ...defaultProps,
    placeableCells: [{ x: 0, y: 0 }, { x: 0, y: 1 }],
    reachHintCells: [{ x: 0, y: 1 }],
    blockedCells: [fort],
  };
  const ghosts = () => screen.queryAllByTestId('placement-ghost');
  const hints = () => screen.queryAllByTestId('placement-reach-hint');

  it('置けるマスにマウスを乗せると札の影が1つ出て、離すと消える', () => {
    render(<BoardGrid {...ghostProps} placingCardId="ballista" />);
    fireEvent.pointerEnter(screen.getByTestId('cell-0-0'));
    expect(ghosts()).toHaveLength(1);
    expect(ghosts()[0]).toHaveAttribute('data-x', '0');
    expect(ghosts()[0]).toHaveAttribute('data-y', '0');

    fireEvent.pointerLeave(screen.getByTestId('cell-0-0'));
    expect(ghosts()).toHaveLength(0);
  });

  it('キーボードで焦点を当てても影が出て、焦点が外れると消える', () => {
    render(<BoardGrid {...ghostProps} placingCardId="ballista" />);
    fireEvent.focus(screen.getByTestId('cell-0-0'));
    expect(ghosts()).toHaveLength(1);

    fireEvent.blur(screen.getByTestId('cell-0-0'));
    expect(ghosts()).toHaveLength(0);
  });

  it('網目のマス（砦）と置けるセルに無いマスでは、影も知らせも出ない', () => {
    render(<BoardGrid {...ghostProps} placingCardId="ballista" />);
    fireEvent.pointerEnter(screen.getByTestId('cell-8-3'));
    expect(ghosts()).toHaveLength(0);
    expect(hints()).toHaveLength(0);

    fireEvent.pointerEnter(screen.getByTestId('cell-5-1'));
    expect(ghosts()).toHaveLength(0);
    expect(hints()).toHaveLength(0);
  });

  it('札を選んでいなければ（placingCardId が無い）どのマスでも影は出ない', () => {
    render(<BoardGrid {...ghostProps} />);
    fireEvent.pointerEnter(screen.getByTestId('cell-0-0'));
    expect(ghosts()).toHaveLength(0);
    fireEvent.pointerEnter(screen.getByTestId('cell-0-1'));
    expect(ghosts()).toHaveLength(0);
    expect(hints()).toHaveLength(0);
  });

  it('射程内の置けるマスでは影と「射程内：置けるが削られる」の知らせが出る。射程外では知らせは出ない', () => {
    render(<BoardGrid {...ghostProps} placingCardId="ballista" />);
    fireEvent.pointerEnter(screen.getByTestId('cell-0-1'));
    expect(ghosts()).toHaveLength(1);
    expect(hints()).toHaveLength(1);
    expect(hints()[0]).toHaveTextContent(REACH_HINT_TEXT);
    expect(REACH_HINT_TEXT).toBe('射程内：置けるが削られる');

    fireEvent.pointerLeave(screen.getByTestId('cell-0-1'));
    fireEvent.pointerEnter(screen.getByTestId('cell-0-0'));
    expect(ghosts()).toHaveLength(1);
    expect(hints()).toHaveLength(0);
  });

  it('射程内でも置けないマスでは、影も知らせも出ない（知らせの条件は影の条件を含む）', () => {
    render(
      <BoardGrid
        {...ghostProps}
        placingCardId="ballista"
        reachHintCells={[{ x: 0, y: 1 }, { x: 1, y: 1 }]}
        blockedCells={[fort, { x: 1, y: 1 }]}
      />
    );
    fireEvent.pointerEnter(screen.getByTestId('cell-1-1'));
    expect(ghosts()).toHaveLength(0);
    expect(hints()).toHaveLength(0);
  });

  it('知らせは一番上の行では下に、それ以外では上に出る（data-side）', () => {
    const { unmount } = render(
      <BoardGrid
        {...ghostProps}
        placingCardId="ballista"
        placeableCells={[{ x: 3, y: 0 }]}
        reachHintCells={[{ x: 3, y: 0 }]}
      />
    );
    fireEvent.pointerEnter(screen.getByTestId('cell-3-0'));
    expect(hints()[0]).toHaveAttribute('data-side', 'below');
    unmount();

    render(<BoardGrid {...ghostProps} placingCardId="ballista" />);
    fireEvent.pointerEnter(screen.getByTestId('cell-0-1'));
    expect(hints()[0]).toHaveAttribute('data-side', 'above');
  });

  it.each([
    [0, 'start'],
    [8, 'end'],
    [4, 'center'],
  ])('知らせの横の揃え: x=%i は %s（盤面の外にはみ出さない）', (x, align) => {
    const pos = { x, y: 1 };
    render(
      <BoardGrid {...ghostProps} placingCardId="ballista" placeableCells={[pos]} reachHintCells={[pos]} />
    );
    fireEvent.pointerEnter(screen.getByTestId(`cell-${x}-1`));
    expect(hints()[0]).toHaveAttribute('data-align', align);
  });

  it('乗せた表示の層は押せない。知らせも押せない（実際に効いている CSS を読む）', () => {
    render(<BoardGrid {...ghostProps} placingCardId="ballista" />);
    fireEvent.pointerEnter(screen.getByTestId('cell-0-1'));
    expect(appliedValueOf(ghosts()[0]!, 'pointer-events')).toBe('none');
    expect(appliedValueOf(hints()[0]!, 'pointer-events')).toBe('none');
  });

  describe('白い点線の枠と札の絵（見た目の作り直しの計画 Task 6）', () => {
    it('置けるマスに乗せると、白い点線の枠（placement-frame）が1つ出る', () => {
      render(<BoardGrid {...ghostProps} placingCardId="ballista" />);
      fireEvent.pointerEnter(screen.getByTestId('cell-0-0'));
      const frames = within(ghosts()[0]!).getAllByTestId('placement-frame');
      expect(frames).toHaveLength(1);
      const border = appliedValueOf(frames[0]!, 'border') ?? '';
      expect(border).toContain('dashed');
      expect(border).toContain('3px');
      expect(border).toContain('rgba(255, 255, 255, 0.9)');
    });

    it('枠は乗せたマスの位置（マスの内側 4%）に置かれる', () => {
      render(<BoardGrid {...ghostProps} placingCardId="ballista" />);
      fireEvent.pointerEnter(screen.getByTestId('cell-0-1'));
      const frame = screen.getByTestId('placement-frame');
      const left = appliedLengthOf(frame, 'left');
      const top = appliedLengthOf(frame, 'top');
      const width = appliedLengthOf(frame, 'width');
      const height = appliedLengthOf(frame, 'height');
      const cellW = 100 / PLAINS_MAP.width;
      const cellH = 100 / PLAINS_MAP.height;
      expect(left).toBeCloseTo(cellW * 0.04, 3);
      expect(top).toBeCloseTo(cellH * (1 + 0.04), 3);
      expect(width).toBeCloseTo(cellW * 0.92, 3);
      expect(height).toBeCloseTo(cellH * 0.92, 3);
    });

    it('札の絵の層は不透明度 0.75 で、影の層全体を 0.5 で薄めない（枠は薄めない）', () => {
      render(<BoardGrid {...ghostProps} placingCardId="ballista" />);
      fireEvent.pointerEnter(screen.getByTestId('cell-0-0'));
      const ghost = ghosts()[0]!;
      expect(appliedValueOf(ghost, 'opacity')).toBeUndefined();
      const art = within(ghost).getByTestId('placement-art');
      expect(appliedValueOf(art, 'opacity')).toBe('0.75');
      expect(art.querySelector('svg[data-art="ballista"]')).not.toBeNull();
      // 枠は絵の層の外にある（絵の不透明度を受けない）
      expect(art.contains(screen.getByTestId('placement-frame'))).toBe(false);
    });

    it('乗せた表示では台座の popIn を止める', () => {
      render(<BoardGrid {...ghostProps} placingCardId="ballista" />);
      fireEvent.pointerEnter(screen.getByTestId('cell-0-0'));
      // `&& *` は `.c.c *{…}` として注入されるため appliedCssOf では拾えない。注入された CSS を直接読む
      const css = Array.from(document.querySelectorAll('style'))
        .map((el) => el.textContent ?? '')
        .join('');
      const classes = ghosts()[0]!.className.split(' ').filter(Boolean);
      expect(classes.some((c) => css.includes(`.${c}.${c} *{animation:none;}`))).toBe(true);
    });
  });

  it('影は選んでいる札の台座の見た目で描かれる', () => {
    render(<BoardGrid {...ghostProps} placingCardId="ballista" />);
    fireEvent.pointerEnter(screen.getByTestId('cell-0-0'));
    const visual = getUnitVisual('ballista');
    const ghost = ghosts()[0]!;
    expect(ghost).toHaveAttribute('aria-hidden', 'true');
    const plate = ghost.querySelector('[data-testid="unit-plate-0-0"]');
    expect(plate).not.toBeNull();
    expect(plate).toHaveAttribute('aria-label', `${roleLabelOf(visual.role)} ${visual.name}`);
    expect(plate!.querySelector('svg[data-art="ballista"]')).not.toBeNull();
  });
});

describe('置けないセルの網目（画面の寸法の設計書 §3.5）', () => {
  const blocked = [{ x: 8, y: 3 }, { x: 0, y: 0 }];

  it('網目は blockedCells のセルにだけ付く', () => {
    render(<BoardGrid {...defaultProps} placeableCells={[{ x: 1, y: 1 }]} blockedCells={blocked} />);
    const marked = document.querySelectorAll('[data-blocked="true"]');
    expect(Array.from(marked).map((el) => el.getAttribute('data-testid')).sort()).toEqual(['cell-0-0', 'cell-8-3']);
  });

  it('網目のセルは「置けない」と読み上げられ、経路外のセルは「設置可」と読まれない', () => {
    render(<BoardGrid {...defaultProps} blockedCells={blocked} />);
    expect(screen.getByTestId('cell-8-3')).toHaveAccessibleName(/置けない/);
    expect(screen.getByTestId('cell-1-1')).toHaveAccessibleName(/経路外/);
    expect(screen.getByTestId('cell-1-1')).not.toHaveAccessibleName(/設置可/);
  });

  it('置けるセルに琥珀の縁取りと黒い縁が無い', () => {
    render(<BoardGrid {...defaultProps} placeableCells={[{ x: 1, y: 1 }]} blockedCells={blocked} />);
    const placeable = screen.getByTestId('cell-1-1');
    expect(appliedValueOf(placeable, 'outline') ?? 'none').toBe('none');
    expect(appliedValueOf(placeable, 'box-shadow') ?? 'none').toBe('none');
  });

  it('置けないセルは灰色の斜線と覆いを描く（本人の選択 2026-12-04。点の網目ではない）', () => {
    render(<BoardGrid {...defaultProps} blockedCells={blocked} />);
    const mesh = screen.getByTestId('cell-8-3').querySelector('[data-mark="blocked"]');
    expect(mesh).not.toBeNull();
    const css = appliedCssOf(mesh!);
    expect(css).toContain(BOARD_COLORS.meshDot);
    expect(css).toContain(`repeating-linear-gradient(${BLOCKED_HATCH_ANGLE_DEG}deg`);
    expect(css).not.toContain('radial-gradient');
    expect(css).toContain(BLOCKED_SHADE_COLOR);
  });

  it('置けるセルには網目の印が無い', () => {
    render(<BoardGrid {...defaultProps} placeableCells={[{ x: 1, y: 1 }]} blockedCells={blocked} />);
    expect(screen.getByTestId('cell-1-1').querySelector('[data-mark="blocked"]')).toBeNull();
  });

  it('blockedCells を渡さなければ網目は0個', () => {
    render(<BoardGrid {...defaultProps} />);
    expect(document.querySelectorAll('[data-blocked="true"]')).toHaveLength(0);
  });
});

describe('置く前の射程の下見（Issue #460）', () => {
  const props = { ...defaultProps, placeableCells: [{ x: 4, y: 3 }, { x: 0, y: 3 }], placingCardId: 'ballista' };
  const rings = () => screen.queryAllByTestId(/^range-overlay-/);
  const litCells = () => screen.queryAllByTestId('covered-path-cell').map((el) => `${el.dataset.x},${el.dataset.y}`);
  const ballistaAt = (x: number, y: number) => ({ cardId: 'ballista', pos: { x, y }, hp: 12, maxHp: 12, cooldownLeft: 0 });
  const forge = { cardId: 'forge', pos: { x: 3, y: 3 }, hp: 8, maxHp: 8, cooldownLeft: 0 };

  it('攻撃塔を選んで置けるマスに乗せると輪が1つ出て、離すと消える', () => {
    render(<BoardGrid {...props} />);
    expect(rings()).toHaveLength(0);
    fireEvent.pointerEnter(screen.getByTestId('cell-4-3'));
    expect(rings()).toHaveLength(1);
    expect(rings()[0]).toHaveAttribute('data-testid', 'range-overlay-4-3');
    fireEvent.pointerLeave(screen.getByTestId('cell-4-3'));
    expect(rings()).toHaveLength(0);
  });

  it('輪の大きさと明るくなる道は、置いた後の能力表示と同じ（隣の鍛冶場の射程の加算も含む）', () => {
    const before = { ...defaultProps.state, units: [forge] };
    const { unmount } = render(<BoardGrid {...props} state={before} />);
    fireEvent.pointerEnter(screen.getByTestId('cell-4-3'));
    const previewWidth = appliedValueOf(rings()[0]!, 'width');
    const previewCells = litCells();
    unmount();

    const after = { ...before, units: [forge, ballistaAt(4, 3)] };
    const placed = buildPlates(after, defaultProps.map).find((plate) => plate.key === '4,3');
    render(<BoardGrid {...defaultProps} state={after} inspectedPlate={placed} />);
    expect(previewWidth).toBeDefined();
    expect(appliedValueOf(rings()[0]!, 'width')).toBe(previewWidth);
    expect(litCells()).toEqual(previewCells);
  });

  it('輪に入る道のマスだけを明るくし、砦は含めない', () => {
    render(<BoardGrid {...props} />);
    fireEvent.pointerEnter(screen.getByTestId('cell-4-3'));
    const expected = coveredPathCells(defaultProps.map, { x: 4, y: 3 }, 2.4)
      .filter((cell) => !(cell.x === 8 && cell.y === 3))
      .map((cell) => `${cell.x},${cell.y}`);
    expect(expected.length).toBeGreaterThan(0);
    expect(litCells()).toEqual(expected);
  });

  it('設置物の能力表示を開いたまま別のマスに乗せても、輪は乗せたマスの1つだけ', () => {
    const state = { ...defaultProps.state, units: [ballistaAt(6, 0)] };
    render(<BoardGrid {...props} state={state} inspectedPlate={buildPlates(state, defaultProps.map)[0]} />);
    fireEvent.pointerEnter(screen.getByTestId('cell-4-3'));
    expect(rings().map((ring) => ring.dataset.testid)).toEqual(['range-overlay-4-3']);
  });

  it('射程の無い札（石壁・棘罠）では輪も明るい道も出ない', () => {
    ['stone-wall', 'spike-trap'].forEach((cardId) => {
      const { unmount } = render(<BoardGrid {...props} placingCardId={cardId} />);
      fireEvent.pointerEnter(screen.getByTestId('cell-4-3'));
      expect(rings()).toHaveLength(0);
      expect(litCells()).toHaveLength(0);
      unmount();
    });
  });

  it('輪は盤面の外へはみ出さない枠の中に描く（端のマスで横スクロールを出さない）', () => {
    render(<BoardGrid {...props} />);
    fireEvent.pointerEnter(screen.getByTestId('cell-0-3'));
    expect(appliedValueOf(rings()[0]!.parentElement!, 'overflow')).toBe('hidden');
  });
});
