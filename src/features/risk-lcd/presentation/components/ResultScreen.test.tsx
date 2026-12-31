import React from 'react';
import { render, screen } from '@testing-library/react';
import ResultScreen from './ResultScreen';
import type { DefeatRecord, GameState, PerkDef, MergedStyle } from '../../domain/types';

// テスト用の最小 GameState を生成
function createTestGameState(overrides?: Partial<GameState>): GameState {
  const defaultStyle: MergedStyle = {
    mu: [1, 2, 4],
    sf: [],
    wm: 0,
    cm: 0,
    sh: 0,
    sp: 0,
    db: 0,
    cb: 0,
    bfSet: [0, 4, 6],
    autoBlock: 0,
  };

  return {
    loadout: ['standard'],
    lane: 1 as GameState['lane'],
    alive: false,
    shields: 0,
    frozen: 0,
    moveOk: true,
    moveCd: 0,
    revive: 0,
    score: 1200,
    total: 35,
    comboCount: 0,
    maxCombo: 1,
    runMaxCombo: 8,
    nearMiss: 0,
    runNearMiss: 5,
    riskScore: 3,
    scoreMult: 1,
    comboBonus: 0,
    stage: 3,
    cycle: 0,
    maxStg: 5,
    curStgCfg: null,
    stageMod: null,
    slowMod: 0,
    speedMod: 0,
    bfAdj: 0,
    bfAdjLane: 0,
    bfAdjExtra: 0,
    baseBonus: 0,
    artState: 'idle',
    walkFrame: 0,
    artFrame: 0,
    st: defaultStyle,
    phase: 'done',
    perks: [],
    perkChoices: null,
    curBf0: [4, 4, 4],
    dailyMode: false,
    practiceMode: false,
    ghostLog: [],
    ...overrides,
  } as GameState;
}

describe('ResultScreen', () => {
  const defaultProps = {
    active: true,
    game: createTestGameState(),
    hasGold: false,
  };

  describe('タイトル表示', () => {
    it('ゲームオーバー時に「GAME OVER」が表示される', () => {
      render(<ResultScreen {...defaultProps} />);
      expect(screen.getByText('GAME OVER')).toBeInTheDocument();
    });

    it('全クリア時に「ALL CLEAR!」が表示される', () => {
      const game = createTestGameState();
      const extra = game as GameState & { _cleared?: boolean };
      extra._cleared = true;
      render(<ResultScreen {...defaultProps} game={game} />);
      expect(screen.getByText('ALL CLEAR!')).toBeInTheDocument();
    });

    it('練習モード終了時に「PRACTICE OVER」が表示される', () => {
      const game = createTestGameState({ practiceMode: true });
      render(<ResultScreen {...defaultProps} game={game} />);
      expect(screen.getByText('PRACTICE OVER')).toBeInTheDocument();
    });

    it('練習モードクリア時に「PRACTICE CLEAR!」が表示される', () => {
      const game = createTestGameState({ practiceMode: true });
      const extra = game as GameState & { _cleared?: boolean };
      extra._cleared = true;
      render(<ResultScreen {...defaultProps} game={game} />);
      expect(screen.getByText('PRACTICE CLEAR!')).toBeInTheDocument();
    });

    it('デイリーモード終了時に「DAILY OVER」が表示される', () => {
      const game = createTestGameState({ dailyMode: true });
      render(<ResultScreen {...defaultProps} game={game} />);
      expect(screen.getByText('DAILY OVER')).toBeInTheDocument();
    });

    it('デイリーモードクリア時に「DAILY CLEAR!」が表示される', () => {
      const game = createTestGameState({ dailyMode: true });
      const extra = game as GameState & { _cleared?: boolean };
      extra._cleared = true;
      render(<ResultScreen {...defaultProps} game={game} />);
      expect(screen.getByText('DAILY CLEAR!')).toBeInTheDocument();
    });
  });

  describe('負けた一瞬と次の一手', () => {
    const defeat: DefeatRecord = {
      lane: 2,
      lanes: [
        { mult: 1, forecast: 8, shelterLeft: 0, fell: false },
        { mult: 2, forecast: 4, shelterLeft: 1, fell: true },
        { mult: 4, forecast: 2, shelterLeft: 0, fell: true },
      ],
    };

    it('倒れたら、倍率・予告の段数と、3レーンの縮図を出す', () => {
      render(<ResultScreen {...defaultProps} game={createTestGameState({ defeat })} />);
      expect(screen.getByText('×4・予告2段のレーンで被弾')).toBeInTheDocument();
      expect(screen.getAllByTestId('defeat-lane').map(lane => lane.textContent)).toEqual(['×1予告8─', '避難予告4╳', '×4予告2╳']);
      expect(screen.queryByText(/ビルド次第/)).not.toBeInTheDocument();
    });

    it('次に買える物と、足りない PT を出す', () => {
      render(<ResultScreen {...defaultProps} nextUnlock={{ name: '危険強調', lack: 38 }} />);
      expect(screen.getByText('あと38PT で 危険強調')).toBeInTheDocument();
    });

    it('PT が足りていれば、買えると出す', () => {
      render(<ResultScreen {...defaultProps} nextUnlock={{ name: '危険強調', lack: 0 }} />);
      expect(screen.getByText('UNLOCK で 危険強調 を買える')).toBeInTheDocument();
    });

    it('PT が入らない練習では、次に買う物を出さない', () => {
      render(<ResultScreen {...defaultProps} game={createTestGameState({ practiceMode: true })} nextUnlock={{ name: '危険強調', lack: 38 }} />);
      expect(screen.queryByText(/危険強調/)).not.toBeInTheDocument();
    });
  });

  describe('統計表示', () => {
    it('スコアが表示される', () => {
      render(<ResultScreen {...defaultProps} />);
      expect(screen.getByText('SCORE')).toBeInTheDocument();
      expect(screen.getByText('1200')).toBeInTheDocument();
    });

    it('ステージ情報が表示される', () => {
      render(<ResultScreen {...defaultProps} />);
      expect(screen.getByText('STAGE')).toBeInTheDocument();
      expect(screen.getByText('4/6')).toBeInTheDocument();
    });

    it('サイクル数が表示される', () => {
      render(<ResultScreen {...defaultProps} />);
      expect(screen.getByText('CYCLES')).toBeInTheDocument();
      expect(screen.getByText('35')).toBeInTheDocument();
    });

    it('最大コンボが表示される', () => {
      render(<ResultScreen {...defaultProps} />);
      expect(screen.getByText('MAX COMBO')).toBeInTheDocument();
      expect(screen.getByText('8')).toBeInTheDocument();
    });

    it('ニアミス回数が表示される', () => {
      render(<ResultScreen {...defaultProps} />);
      expect(screen.getByText('NEAR MISS')).toBeInTheDocument();
      expect(screen.getByText('5')).toBeInTheDocument();
    });

    it('ハイリスク回数が表示される', () => {
      render(<ResultScreen {...defaultProps} />);
      expect(screen.getByText('HIGH RISK')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();
    });
  });

  describe('ベストの表示', () => {
    const renderWith = (score: number, extra: object, overrides?: Partial<GameState>) =>
      render(<ResultScreen {...defaultProps} game={{ ...createTestGameState({ score, ...overrides }), ...extra }} />);

    it('更新したら NEW BEST を出す', () => {
      renderWith(1200, { _bestBefore: 1000, _styleBestBefore: 500 });
      expect(screen.getByText(/NEW BEST! 1000 → 1200/)).toBeInTheDocument();
    });

    it('全体に届かなくても、装備ごとのベストを更新したら出す', () => {
      renderWith(800, { _bestBefore: 1000, _styleBestBefore: 500 });
      expect(screen.getByText(/^BEST: 1000/)).toBeInTheDocument();
      expect(screen.getByText(/この装備の NEW BEST! 500 → 800/)).toBeInTheDocument();
    });

    it('デイリーは、その日のベストと比べる', () => {
      renderWith(800, { _bestBefore: 800 }, { dailyMode: true });
      expect(screen.getByText("TODAY'S BEST: 800")).toBeInTheDocument();
      expect(screen.queryByText(/NEW BEST/)).not.toBeInTheDocument();
    });

    it('EXTRA で終えたら、本編のステージ数と EXTRA の段を並べる', () => {
      renderWith(800, {}, { stage: 7, maxStg: 4 });
      expect(screen.getByText('5/5 +EX3')).toBeInTheDocument();
    });
  });

  describe('PT獲得表示', () => {
    it('獲得PTが表示される', () => {
      const game = createTestGameState({ score: 1000 });
      const extra = game as GameState & { _earnedPt?: number };
      extra._earnedPt = 100;
      render(<ResultScreen {...defaultProps} game={game} />);
      expect(screen.getByText(/\+100PT/)).toBeInTheDocument();
    });

    it('ゴールド所持時に (×2) が表示される', () => {
      const game = createTestGameState({ score: 1000 });
      const extra = game as GameState & { _earnedPt?: number };
      extra._earnedPt = 200;
      render(<ResultScreen {...defaultProps} game={game} hasGold={true} />);
      expect(screen.getByText(/×2/)).toBeInTheDocument();
    });

    it('練習モードでは「PT獲得なし」が表示される', () => {
      const game = createTestGameState({ practiceMode: true });
      render(<ResultScreen {...defaultProps} game={game} />);
      expect(screen.getByText('PT獲得なし')).toBeInTheDocument();
    });
  });

  describe('パーク・ビルド表示', () => {
    it('パークがある場合にビルド情報が表示される', () => {
      const perks: PerkDef[] = [
        { id: 'shield', nm: '緊急防壁', ds: 'シールド+1', tp: 'buff', ic: '◆', fn: () => {} },
        { id: 'slow', nm: '時の砂', ds: '速度-15%', tp: 'buff', ic: '◷', fn: () => {} },
      ];
      const game = createTestGameState({ perks });
      render(<ResultScreen {...defaultProps} game={game} />);
      expect(screen.getByText(/BUILD:/)).toBeInTheDocument();
      expect(screen.getByText(/◆緊急防壁/)).toBeInTheDocument();
    });

    it('パークがない場合はビルド情報が非表示', () => {
      const game = createTestGameState({ perks: [] });
      render(<ResultScreen {...defaultProps} game={game} />);
      expect(screen.queryByText(/BUILD:/)).not.toBeInTheDocument();
    });
  });

  describe('共有ボタン', () => {
    it('COPY ボタンが表示される', () => {
      render(<ResultScreen {...defaultProps} />);
      expect(screen.getByText('COPY')).toBeInTheDocument();
    });

    it('練習モードでは共有ボタンが非表示', () => {
      const game = createTestGameState({ practiceMode: true });
      render(<ResultScreen {...defaultProps} game={game} />);
      expect(screen.queryByText('COPY')).not.toBeInTheDocument();
    });

    it('「PRESS ANY BUTTON」が表示される', () => {
      render(<ResultScreen {...defaultProps} />);
      expect(screen.getByText('PRESS ANY BUTTON')).toBeInTheDocument();
    });
  });

  describe('game が null の場合', () => {
    it('空のレイヤーが表示される', () => {
      const { container } = render(<ResultScreen active={true} game={null} hasGold={false} />);
      expect(screen.queryByText('GAME OVER')).not.toBeInTheDocument();
      expect(container.firstChild).toBeInTheDocument();
    });
  });
});
