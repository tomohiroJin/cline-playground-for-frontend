/**
 * use-game-audio のテスト（ボス戦の BGM の切り替え）
 */
import { renderHook, act } from '@testing-library/react';
import { useGameAudio } from './use-game-audio';
import { useBossBattle } from './use-boss-battle';
import { playBossBgm, playStageGameBgm, stopBgm } from '../../infrastructure/audio/bgm';
import { ScreenState, ScreenStateValue } from '../../domain/types/game-state';
import { Enemy, EnemyType } from '../../domain/types/enemy';
import { anEnemy } from '../../__tests__/builders/enemy-builder';

jest.mock('../../infrastructure/audio/audio-context', () => ({
  enableAudio: jest.fn().mockResolvedValue(true),
}));
jest.mock('../../infrastructure/audio/bgm', () => ({
  playTitleBgm: jest.fn(),
  playStageGameBgm: jest.fn(),
  playBossBgm: jest.fn(),
  playClearJingle: jest.fn(),
  playGameOverJingle: jest.fn(),
  stopBgm: jest.fn(),
  updateBgmSettings: jest.fn(),
}));

const player = { x: 0, y: 0 };
const boss = (x: number, hp = 10): Enemy => ({ ...anEnemy().at(x, 0).build(), type: EnemyType.BOSS, chaseRange: 15, hp });

interface Props { screen: ScreenStateValue; enemies: Enemy[] }

async function setup(initialProps: Props) {
  const hook = renderHook(({ screen, enemies }: Props) => {
    const isBossBattle = useBossBattle(screen, enemies, player);
    return useGameAudio(screen, 2, isBossBattle);
  }, { initialProps });
  await act(async () => { await hook.result.current.handleEnableAudio(); });
  return hook;
}

describe('ボス戦の BGM', () => {
  beforeEach(() => jest.clearAllMocks());

  it('ボスに近づくとボスの BGM、倒すとステージの BGM に戻る', async () => {
    const { rerender } = await setup({ screen: ScreenState.GAME, enemies: [boss(20)] });
    expect(playStageGameBgm).toHaveBeenLastCalledWith(2);
    expect(playBossBgm).not.toHaveBeenCalled();

    rerender({ screen: ScreenState.GAME, enemies: [boss(4)] });
    expect(playBossBgm).toHaveBeenCalledTimes(1);

    jest.mocked(playStageGameBgm).mockClear();
    rerender({ screen: ScreenState.GAME, enemies: [boss(4, 0)] });
    expect(playStageGameBgm).toHaveBeenCalledWith(2);
  });

  it('ボスから逃げ切るとステージの BGM に戻る', async () => {
    const { rerender } = await setup({ screen: ScreenState.GAME, enemies: [boss(4)] });
    expect(playBossBgm).toHaveBeenCalledTimes(1);
    jest.mocked(playStageGameBgm).mockClear();
    rerender({ screen: ScreenState.GAME, enemies: [boss(10)] });
    expect(playStageGameBgm).not.toHaveBeenCalled();
    rerender({ screen: ScreenState.GAME, enemies: [boss(16)] });
    expect(playStageGameBgm).toHaveBeenCalledTimes(1);
  });

  it('ボス戦の途中で倒れたら BGM を止める', async () => {
    const { rerender } = await setup({ screen: ScreenState.GAME, enemies: [boss(4)] });
    jest.mocked(stopBgm).mockClear();
    jest.mocked(playStageGameBgm).mockClear();
    rerender({ screen: ScreenState.DYING, enemies: [boss(4)] });
    expect(stopBgm).toHaveBeenCalled();
    expect(playStageGameBgm).not.toHaveBeenCalled();
  });
});
