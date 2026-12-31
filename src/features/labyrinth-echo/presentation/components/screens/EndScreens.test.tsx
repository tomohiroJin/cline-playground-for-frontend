/**
 * 迷宮の残響 - EndScreens コンポーネントテスト
 *
 * GameOverScreen / VictoryScreen の表示・コールバックをテスト。
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GameOverScreen, VictoryScreen } from './EndScreens';
import { ENDINGS, DEATH_FLAVORS, DEATH_TIPS } from '../../../domain/constants/ending-defs';
import { DIFFICULTY } from '../../../domain/constants/difficulty-defs';
import { FLOOR_META } from '../../../domain/constants/floor-meta';
import type { LogEntry } from '../../../domain/models/game-state';
import { createTestPlayer, createTestMeta } from '../../../__tests__/helpers/factories';

const normalDiff = DIFFICULTY.find(d => d.id === 'normal')!;

const baseMeta = createTestMeta({
  runs: 3, escapes: 1, kp: 20, bestFloor: 4,
  totalEvents: 30, endings: ["standard"], totalDeaths: 2,
});

const deadPlayer = createTestPlayer({ hp: 0, maxHp: 100, mn: 20, maxMn: 80 });
const alivePlayer = createTestPlayer({ hp: 45, maxHp: 100, mn: 30, maxMn: 80, inf: 12 });

const sampleLog: LogEntry[] = [
  { fl: 1, step: 1, ch: "探索した", hp: -10, mn: -5, inf: 2 },
  { fl: 1, step: 2, ch: "休憩した", hp: 5, mn: 5, inf: 0 },
];

// ── GameOverScreen ──────────────────────────────────────

describe('GameOverScreen', () => {
  const makeProps = (overrides: Partial<Parameters<typeof GameOverScreen>[0]> = {}) => ({
    particles: <div data-testid="particles" />,
    player: deadPlayer,
    meta: baseMeta,
    diff: normalDiff,
    floor: 3,
    floorMeta: FLOOR_META[3],
    floorColor: FLOOR_META[3].color,
    progressPct: 55,
    log: sampleLog,
    usedSecondLife: false,
    drainInfo: { hp: 0, mn: -2 },
    startRun: jest.fn(),
    setPhase: jest.fn(),
    ...overrides,
  });

  it('「探索失敗」が表示される', () => {
    // Arrange & Act
    render(<GameOverScreen {...makeProps()} />);

    // Assert
    expect(screen.getByText('探索失敗')).toBeInTheDocument();
  });

  it('新規データで失敗した直後に、最後の選択と増減、次に試すことが1つ出る', () => {
    render(<GameOverScreen {...makeProps({ meta: createTestMeta({ runs: 1, totalDeaths: 1 }) })} />);

    expect(screen.getByText('「休憩した」')).toBeInTheDocument();
    expect(screen.getByText('体力 +5・精神 +5・侵蝕（精神 −2）')).toBeInTheDocument();
    expect(screen.getByText(/^探索者で生還する/)).toBeInTheDocument();
    expect(screen.getAllByText('次に試すこと')).toHaveLength(1);
  });

  it('HP 0のプレイヤーを渡すと死因「体力消耗」が表示される', () => {
    // Arrange & Act
    render(<GameOverScreen {...makeProps()} />);

    // Assert
    expect(screen.getByText('体力消耗')).toBeInTheDocument();
  });

  it('MN 0のプレイヤーを渡すと死因「精神崩壊」が表示される', () => {
    // Arrange
    const mentalDead = createTestPlayer({ hp: 50, maxHp: 100, mn: 0, maxMn: 80 });

    // Act
    render(<GameOverScreen {...makeProps({ player: mentalDead })} />);

    // Assert
    expect(screen.getByText('精神崩壊')).toBeInTheDocument();
  });

  it('到達階層が表示される', () => {
    // Arrange & Act
    render(<GameOverScreen {...makeProps()} />);

    // Assert
    expect(screen.getAllByText(/第3層/).length).toBeGreaterThan(0);
  });

  it('獲得知見ポイントが表示される', () => {
    // Arrange & Act
    render(<GameOverScreen {...makeProps()} />);

    // Assert
    expect(screen.getByText(/獲得知見/)).toBeInTheDocument();
  });

  it('「再び挑む」ボタンをクリックするとstartRunが呼ばれる', async () => {
    // Arrange
    const user = userEvent.setup();
    const props = makeProps();
    render(<GameOverScreen {...props} />);

    // Act
    await user.click(screen.getByText('再び挑む'));

    // Assert
    expect(props.startRun).toHaveBeenCalledTimes(1);
  });

  it('「タイトル」ボタンをクリックするとsetPhase("title")が呼ばれる', async () => {
    // Arrange
    const user = userEvent.setup();
    const props = makeProps();
    render(<GameOverScreen {...props} />);

    // Act
    await user.click(screen.getByText('タイトル'));

    // Assert
    expect(props.setPhase).toHaveBeenCalledWith('title');
  });

  it('KPがある場合に知見の継承ボタンが表示される', () => {
    // Arrange & Act
    render(<GameOverScreen {...makeProps()} />);

    // Assert
    expect(screen.getByText(/知見の継承/)).toBeInTheDocument();
  });

  it('usedSecondLife=trueを渡すと二度目の命の表示がある', () => {
    // Arrange & Act
    render(<GameOverScreen {...makeProps({ usedSecondLife: true })} />);

    // Assert
    expect(screen.getByText(/二度目の命/)).toBeInTheDocument();
  });

  const mentalDeadPlayer = createTestPlayer({ hp: 50, maxHp: 100, mn: 0, maxMn: 80 });

  it.each([
    ['体力消耗', deadPlayer, 0, 0],
    ['体力消耗', deadPlayer, 1, 1],
    ['体力消耗', deadPlayer, 2, 2],
    ['精神崩壊', mentalDeadPlayer, 0, 0],
    ['精神崩壊', mentalDeadPlayer, 3, 0],
  ] as const)('死因「%s」の文章は探索回数で順に回る（%#）', (cause, player, runs, index) => {
    // Arrange & Act
    render(<GameOverScreen {...makeProps({ player, meta: { ...baseMeta, runs } })} />);

    // Assert
    expect(screen.getByText(DEATH_FLAVORS[cause][index])).toBeInTheDocument();
  });

  it.each([
    ['体力消耗', deadPlayer, 1, 1],
    ['体力消耗', deadPlayer, 4, 0],
    ['精神崩壊', mentalDeadPlayer, 2, 2],
  ] as const)('死因「%s」の助言は探索回数で順に回る（%#）', (cause, player, runs, index) => {
    // Arrange & Act
    render(<GameOverScreen {...makeProps({ player, meta: { ...baseMeta, runs } })} />);

    // Assert
    expect(screen.getByText(DEATH_TIPS[cause][index])).toBeInTheDocument();
  });

  it.each([
    [2, DEATH_TIPS.early],
    [3, DEATH_TIPS.mid],
    [4, DEATH_TIPS.mid],
    [5, DEATH_TIPS.late],
  ])('第%i層で倒れるとその深さの助言が表示される', (floor, tip) => {
    // Arrange & Act
    render(<GameOverScreen {...makeProps({ floor })} />);

    // Assert
    expect(screen.getByText(tip)).toBeInTheDocument();
  });
});

// ── VictoryScreen ──────────────────────────────────────

describe('VictoryScreen', () => {
  const standardEnding = ENDINGS.find(e => e.id === 'standard') ?? ENDINGS[ENDINGS.length - 1];

  const makeProps = (overrides: Partial<Parameters<typeof VictoryScreen>[0]> = {}) => ({
    particles: <div data-testid="particles" />,
    ending: standardEnding,
    isNewEnding: false,
    isNewDiffClear: false,
    reward: null,
    diff: normalDiff,
    player: alivePlayer,
    usedSecondLife: false,
    log: sampleLog,
    meta: baseMeta,
    floor: 5,
    startRun: jest.fn(),
    setPhase: jest.fn(),
    ...overrides,
  });

  it('新規データで生還した直後に、まだ見ていない結末の条件が、結末の一覧より上に1つ出る', () => {
    render(<VictoryScreen {...makeProps({ meta: createTestMeta({ runs: 1, escapes: 1, endings: ['standard'] }) })} />);

    const heading = screen.getByText('次に試すこと');
    expect(screen.getByText(/情報値を35より多く集めて脱出する/)).toBeInTheDocument();
    expect(heading.compareDocumentPosition(screen.getByText(/エンディング回収/)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('得た断片と、圧の分も含めた知見、解禁された継承を伝える', () => {
    const lian = ['f_lian_1', 'f_lian_2', 'f_lian_3', 'f_lian_4'];
    const reward = { kp: 9, kpParts: { base: 3, ending: 1, pressure: 4, revenants: 1 }, fragments: ['f_lian_3', 'f_lian_4'] };
    render(<VictoryScreen {...makeProps({ reward, meta: { ...baseMeta, fragments: lian } })} />);

    expect(screen.getByText(/獲得知見 \+9pt/)).toBeInTheDocument();
    expect(screen.getByText(/圧4 \+ 亡霊1/)).toBeInTheDocument();
    expect(screen.getByText(/残響の断片 \+2/)).toBeInTheDocument();
    expect(screen.getByText(/「記録者の継承」が解禁された/)).toBeInTheDocument();
  });

  it('前から持っている継承は、解禁として伝えない', () => {
    const reward = { kp: 4, kpParts: { base: 3, ending: 1, pressure: 0, revenants: 0 }, fragments: ['f_twins_1'] };
    render(<VictoryScreen {...makeProps({ reward, meta: { ...baseMeta, fragments: ['f_lian_1', 'f_lian_2', 'f_lian_3', 'f_lian_4', 'f_twins_1'] } })} />);

    expect(screen.queryByText(/解禁された/)).toBeNull();
  });

  it('エンディング名が表示される', () => {
    // Arrange & Act
    render(<VictoryScreen {...makeProps()} />);

    // Assert
    expect(screen.getAllByText(standardEnding.name).length).toBeGreaterThan(0);
  });

  it('エンディング説明が表示される', () => {
    // Arrange & Act
    render(<VictoryScreen {...makeProps()} />);

    // Assert — desc には改行が含まれるため部分一致で検索
    const firstLine = standardEnding.description.split('\n')[0];
    // eslint-disable-next-line security/detect-non-literal-regexp
    expect(screen.getByText(new RegExp(firstLine.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))).toBeInTheDocument();
  });

  it('floor propが正しく渡されPageがエラーなくレンダーされる', () => {
    // Arrange & Act
    const { container } = render(<VictoryScreen {...makeProps({ floor: 5 })} />);

    // Assert
    expect(container.querySelector('.card')).toBeInTheDocument();
  });

  it('isNewEnding=trueを渡すとNEW ENDINGバッジが表示される', () => {
    // Arrange & Act
    render(<VictoryScreen {...makeProps({ isNewEnding: true })} />);

    // Assert
    expect(screen.getByText(/NEW ENDING/)).toBeInTheDocument();
  });

  it('isNewDiffClear=trueを渡すと初クリアバッジが表示される', () => {
    // Arrange & Act
    render(<VictoryScreen {...makeProps({ isNewDiffClear: true })} />);

    // Assert
    expect(screen.getByText(/初クリア/)).toBeInTheDocument();
  });

  it('獲得知見ポイントが正しく計算されて表示される', () => {
    // Arrange & Act
    render(<VictoryScreen {...makeProps()} />);

    // Assert
    const expectedKp = (normalDiff.rewards.kpOnWin ?? 4) + standardEnding.bonusKp;
    // eslint-disable-next-line security/detect-non-literal-regexp
    expect(screen.getByText(new RegExp(`\\+${expectedKp}pt`))).toBeInTheDocument();
  });

  it('エンディング回収グリッドが表示される', () => {
    // Arrange & Act
    render(<VictoryScreen {...makeProps()} />);

    // Assert
    expect(screen.getByText(/回収済/)).toBeInTheDocument();
  });

  it('「新たな探索へ」ボタンをクリックするとstartRunが呼ばれる', async () => {
    // Arrange
    const user = userEvent.setup();
    const props = makeProps();
    render(<VictoryScreen {...props} />);

    // Act
    await user.click(screen.getByText('新たな探索へ'));

    // Assert
    expect(props.startRun).toHaveBeenCalledTimes(1);
  });

  it('「タイトル」ボタンをクリックするとsetPhase("title")が呼ばれる', async () => {
    // Arrange
    const user = userEvent.setup();
    const props = makeProps();
    render(<VictoryScreen {...props} />);

    // Act
    await user.click(screen.getByText('タイトル'));

    // Assert
    expect(props.setPhase).toHaveBeenCalledWith('title');
  });

  it('残存HPと精神が生還記録に表示される', () => {
    // Arrange & Act
    render(<VictoryScreen {...makeProps()} />);

    // Assert
    expect(screen.getByText(`${alivePlayer.hp}/${alivePlayer.maxHp}`)).toBeInTheDocument();
    expect(screen.getByText(`${alivePlayer.mn}/${alivePlayer.maxMn}`)).toBeInTheDocument();
  });
});
