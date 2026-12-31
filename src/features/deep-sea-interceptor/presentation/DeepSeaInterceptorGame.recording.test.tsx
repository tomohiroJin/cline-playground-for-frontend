/**
 * 各画面の HTML と操作の記録
 *
 * 状態と時刻を固定して画面を描き、HTML の要約を比べる。要素の並び・文言・スタイルが
 * 1つでも変わると失敗する。
 */
import React from 'react';
import { createHash } from 'crypto';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import DeepSeaInterceptorGame from './DeepSeaInterceptorGame';
import {
  buildBubble, buildBullet, buildEnemy, buildEnemyBullet, buildGameState, buildItem, buildParticle, buildUiState,
  resetTestIdCounter,
} from '../test-factories';
import { ACHIEVEMENT_LIST } from '../domain/achievements';
import { STAGE_CONFIG } from '../domain/constants';
import { ITEM_EFFECTS } from './how-to-play-info';
import type { GameState, ItemType, UiState, WeaponType } from '../domain/types';

const NOW = new Date('2026-12-25T00:00:00Z').getTime();
const mockCalls: string[] = [];
let mockGame: Record<string, unknown> = {};

jest.mock('./hooks/use-deep-sea-game', () => ({ useDeepSeaGame: () => mockGame }));

const spy = (name: string) => (...args: unknown[]) => {
  mockCalls.push([name, ...args.filter(arg => typeof arg !== 'object')].join(':'));
};

const show = (gameState: string, options: { ui?: Partial<UiState>; game?: Partial<GameState>; [field: string]: unknown } = {}) => {
  const { ui, game, ...rest } = options;
  mockGame = {
    gameState,
    uiState: buildUiState({ highScore: 12345, ...ui }),
    gameData: { current: buildGameState({ gameStartTime: NOW - 125000, ...game }) },
    selectedWeapon: 'torpedo',
    selectedDifficulty: 'standard',
    newAchievements: [],
    testMode: false,
    now: NOW,
    startGame: spy('startGame'),
    startPractice: spy('startPractice'),
    showsTouchControls: true,
    toggleTouchControls: spy('toggleTouchControls'),
    setGameState: spy('setGameState'),
    setSelectedWeapon: spy('setSelectedWeapon'),
    setSelectedDifficulty: spy('setSelectedDifficulty'),
    togglePause: spy('togglePause'),
    handleTouchCharge: spy('handleTouchCharge'),
    handleTouchShoot: spy('handleTouchShoot'),
    handleTouchMove: spy('handleTouchMove'),
    ...rest,
  };
  return render(<DeepSeaInterceptorGame />).container;
};

/** クラス名は部品を読み込む順番で変わるので、適用されているスタイルに置き換えて要約する */
const summarize = (container: HTMLElement) => {
  const names = new Map<string, string>();
  const styles: string[] = [];
  for (const element of container.querySelectorAll('[class]')) {
    const className = element.getAttribute('class') ?? '';
    if (!names.has(className)) names.set(className, `c${names.size}`);
    const computed = getComputedStyle(element);
    styles.push(Array.from(computed).map(key => `${key}:${computed.getPropertyValue(key)}`)
      .filter(line => !line.startsWith('animation')).join(';'));
    element.setAttribute('class', names.get(className) ?? '');
  }
  const hash = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);
  return {
    elements: container.querySelectorAll('*').length,
    text: container.textContent?.replace(/\s+/g, ' ').slice(0, 300),
    html: hash(container.innerHTML),
    styles: hash(styles.join('\n')),
  };
};

const ITEM_TYPES: ItemType[] = ['power', 'speed', 'shield', 'spread', 'bomb', 'life'];
const WEAPONS: WeaponType[] = ['torpedo', 'sonarWave', 'bioMissile'];

describe('各画面の記録', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
    resetTestIdCounter();
    mockCalls.length = 0;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([
    ['最初の表示', {}],
    ['ソナーと新兵を選ぶ', { selectedWeapon: 'sonarWave', selectedDifficulty: 'cadet' }],
    ['ミサイルと深淵を選ぶ・テストモード', { selectedWeapon: 'bioMissile', selectedDifficulty: 'abyss', testMode: true }],
  ])('タイトル: %s', (_name, options) => {
    expect(summarize(show('title', options))).toMatchSnapshot();
  });

  it.each([
    ['ゲームオーバー', 'gameover', {}],
    ['開始時刻が無い', 'gameover', { game: { gameStartTime: 0 }, ui: { stage: 9 } }],
    ['クリア（実績あり）', 'ending', {
      ui: { stage: 5, score: 98765, lives: 5, maxCombo: 42, grazeCount: 7, difficulty: 'abyss', weaponType: 'bioMissile' },
      newAchievements: [{ id: 'a', name: '実績A', description: '説明A' }, { id: 'b', name: '実績B', description: '説明B' }],
    }],
    ...[0, 2, 5, 9].map(livesLost => [`被弾 ${livesLost}`, 'ending', { ui: { maxCombo: 100 }, game: { livesLost } }] as const),
  ] as const)('結果: %s', (_name, state, options) => {
    expect(summarize(show(state, options as Parameters<typeof show>[1]))).toMatchSnapshot();
  });

  it.each<[string, Parameters<typeof show>[1]]>([
    ['始まり', {}],
    ['右への海流', { game: { currentDirection: 1 } }],
    ['左への海流', { game: { currentDirection: -1 } }],
    ['機雷原', { ui: { stage: 2 } }],
    ['熱水柱', { ui: { stage: 3 }, game: {
      thermalVents: [{ x: 100, width: 60, active: false, startTime: NOW, warningTime: 1000 }, { x: 300, width: 60, active: true, startTime: NOW, warningTime: 1000 }],
    } }],
    ['発光', { ui: { stage: 4 }, game: { luminescence: true } }],
    ['水圧の壁が無い', { ui: { stage: 5 } }],
    ['水圧の壁', { ui: { stage: 5 }, game: { pressureBounds: { left: 50, right: 380 } } }],
    ['水圧以外のステージでは壁を出さない', { ui: { stage: 4 }, game: { pressureBounds: { left: 50, right: 380 } } }],
    ['警告の出始め', { ui: { stage: 2 }, game: { bossWarning: true, bossWarningStartTime: NOW - 500 } }],
    ['警告にボスの名前が出る', { ui: { stage: 2 }, game: { bossWarning: true, bossWarningStartTime: NOW - 501 } }],
    ['名前の無いボスの警告', { ui: { stage: 1 }, game: { bossWarning: true, bossWarningStartTime: NOW - 9000 } }],
    ['ボス撃破', { game: { bossDefeated: true } }],
    ['ステージクリア', { ui: { stage: 3 }, game: { stageClearTime: NOW - 1999, maxCombo: 12, grazeCount: 3 } }],
    ['ステージクリアの表示が消える', { ui: { stage: 3 }, game: { stageClearTime: NOW - 2000 } }],
    ['チャージ中', { game: { charging: true, chargeLevel: 0.5 } }],
    ['チャージ完了', { game: { charging: true, chargeLevel: 0.8 } }],
    ['揺れとフラッシュとグレイズ', { game: { screenShake: 5, screenFlash: 3, grazeFlashTime: NOW - 299 } }],
    ['無敵とシールド', { ui: { shieldEndTime: NOW + 1 }, game: { invincible: true } }],
    ['テストモード', { testMode: true, ui: { testMode: true, lives: 99 } }],
  ])('プレイ: %s', (_name, options) => {
    expect(summarize(show('playing', options))).toMatchSnapshot();
  });

  it('ポーズ: 画面のボタンで止め、窓のボタンで再開かタイトルへ進む', () => {
    const playing = show('playing');
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'ポーズ' }));
    playing.remove();

    show('paused');
    expect(screen.getByRole('dialog', { name: 'ポーズ中' })).toHaveTextContent('グレイズ');
    fireEvent.click(screen.getByRole('button', { name: '再開' }));
    fireEvent.click(screen.getByRole('button', { name: /やめてタイトルへ/ }));
    expect(mockCalls).toEqual(['togglePause', 'togglePause', 'setGameState:title']);
  });

  it('ポーズ中に、画面の操作ボタンを出すか隠すかを切り替えられること', () => {
    show('paused', { showsTouchControls: false });
    expect(screen.queryByRole('button', { name: 'SHOT' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /画面の操作ボタン: 隠す/ }));
    expect(mockCalls).toEqual(['toggleTouchControls']);
  });

  it('溜め終わると自機が光り、直撃すると閃光が出て、短い間に消えること', () => {
    show('playing', { game: { charging: true, chargeLevel: 0.79 } });
    expect(screen.queryByTestId('charge-ready')).toBeNull();
    cleanup();
    show('playing', { game: { charging: true, chargeLevel: 0.8, chargeImpact: { x: 400, y: 200, time: NOW - 100 } } });
    expect(screen.getByTestId('charge-ready')).toBeInTheDocument();
    expect(screen.getByTestId('charge-impact')).toBeInTheDocument();
    cleanup();
    show('playing', { game: { chargeImpact: { x: 400, y: 200, time: NOW - 350 } } });
    expect(screen.queryByTestId('charge-impact')).toBeNull();
  });

  it('縦に並ぶ敵が出たとき、使っている操作に合わせて溜め方を出すこと', () => {
    const game = { chargeLessonTime: NOW - 100 };
    show('playing', { game, showsTouchControls: false });
    expect(screen.getByText(/^X を押し続けて離すと縦に並んだ敵/)).toBeInTheDocument();
    cleanup();
    show('playing', { game, ui: { weaponType: 'bioMissile' } });
    expect(screen.getByText(/^CHARGE を押し続けて離すと敵を追う弾/)).toBeInTheDocument();
  });

  it('タイトルから遊び方を開くと、全てのアイテムの効果を読めること', () => {
    show('title');
    fireEvent.click(screen.getByRole('button', { name: /遊び方/ }));
    const dialog = screen.getByRole('dialog', { name: '遊び方' });
    for (const text of ['コンボ', 'グレイズ', ...Object.values(ITEM_EFFECTS)]) expect(dialog).toHaveTextContent(text);
    fireEvent.click(screen.getByRole('button', { name: '閉じる' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('タイトルから実績の一覧を開くと、10個すべての解除の状況と条件を読めること', () => {
    localStorage.setItem('deep_sea_interceptor_achievements', JSON.stringify({ unlockedIds: ['first_sortie', 'rank_s'], lastUpdated: 1 }));
    show('title');
    fireEvent.click(screen.getByRole('button', { name: '実績を見る' }));
    const dialog = screen.getByRole('dialog', { name: '実績' });
    expect(dialog).toHaveTextContent('解除 2 / 10');
    expect(screen.getAllByText('★ 解除')).toHaveLength(2);
    expect(screen.getAllByText('☆ 未解除')).toHaveLength(8);
    for (const { name, description } of ACHIEVEMENT_LIST) {
      expect(dialog).toHaveTextContent(name);
      expect(dialog).toHaveTextContent(description);
    }
    localStorage.clear();
  });

  it('面に入って5秒間だけ、その面の説明を出すこと', () => {
    const { hint } = STAGE_CONFIG[3];
    show('playing', { ui: { stage: 3 }, game: { stageClearTime: NOW - 4999 } });
    expect(screen.getByText(hint)).toBeInTheDocument();
    cleanup();
    show('playing', { ui: { stage: 3 }, game: { stageClearTime: NOW - 5000 } });
    expect(screen.queryByText(hint)).toBeNull();
  });

  it('暗闇はステージ4だけに出て、発光している間は晴れること', () => {
    show('playing', { ui: { stage: 4 } });
    expect(screen.getByTestId('darkness')).toHaveStyle({ opacity: '1' });
    cleanup();
    show('playing', { ui: { stage: 4 }, game: { luminescence: true } });
    expect(screen.getByTestId('darkness')).toHaveStyle({ opacity: '0' });
    cleanup();
    show('playing', { ui: { stage: 3 } });
    expect(screen.queryByTestId('darkness')).toBeNull();
  });

  it('プレイ: 全ての種類の物が重なる順番', () => {
    const game: Partial<GameState> = {
      bullets: WEAPONS.map(weaponType => buildBullet({ weaponType, charged: weaponType === 'sonarWave' })),
      enemies: [buildEnemy(), buildEnemy({ enemyType: 'mine' }), buildEnemy({ enemyType: 'boss2', hp: 5, maxHp: 10 })],
      enemyBullets: [buildEnemyBullet()],
      items: ITEM_TYPES.map(itemType => buildItem({ itemType })),
      particles: [buildParticle({ life: 5 })],
      bubbles: [buildBubble()],
      charging: true,
      bossWarning: true,
      bossDefeated: true,
      stageClearTime: NOW - 1,
    };
    expect(summarize(show('playing', { game }))).toMatchSnapshot();
  });

  it('タイトルと結果の操作を、決まった関数へ渡す', () => {
    const title = show('title');
    for (const label of ['ソナーウェーブ', 'バイオミサイル']) fireEvent.click(screen.getByText(label));
    for (const { label } of Object.values(jest.requireActual('../domain/constants').DIFFICULTY_CONFIG) as { label: string }[]) {
      fireEvent.click(screen.getByText(label));
    }
    fireEvent.click(screen.getByText('START GAME'));
    title.remove();
    show('gameover');
    fireEvent.click(screen.getByText('RETRY'));
    fireEvent.click(screen.getByText('TITLE'));
    expect(mockCalls).toMatchSnapshot();
  });
});
