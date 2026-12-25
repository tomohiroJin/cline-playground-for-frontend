/**
 * 1フレームごとの状態の記録
 *
 * 種と時刻を固定し、動き回って撃ちながら全ステージを進める。毎フレームの状態・音の順番・
 * 次の乱数の要約を比べるので、フレームの中の処理の順番が変わると失敗する。
 */
import { createHash } from 'crypto';
import { createSeededRandom } from '../../../tests/seeded-random';
import { createInitialGameState, createInitialUiState } from './initial-state';
import { updateFrame } from './game-logic';
import type { Difficulty, WeaponType } from './types';
import { createBulletsForWeapon } from './weapon';

const START = new Date('2026-12-25T00:00:00Z').getTime();
const FRAMES = 7000;
const DIFFICULTIES: readonly Difficulty[] = ['cadet', 'standard', 'abyss'];
const WEAPONS: readonly WeaponType[] = ['torpedo', 'sonarWave', 'bioMissile'];

describe('1フレームごとの状態の記録', () => {
  let random: () => number;

  beforeEach(() => {
    random = createSeededRandom(20261226);
    // 識別子に使う乱数も固定する
    jest.spyOn(Math, 'random').mockImplementation(() => random());
    jest.useFakeTimers({ now: START });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it.each([1, 2, 3, 4, 5])('ステージ%d から進める', stage => {
    const gd = createInitialGameState();
    gd.gameStartTime = START;
    let ui = {
      ...createInitialUiState(500),
      stage,
      lives: 100,
      power: 3,
      difficulty: DIFFICULTIES[stage % 3],
      weaponType: WEAPONS[stage % 3],
    };
    const digest = createHash('sha256');
    const sounds: Record<string, number> = {};
    const events: string[] = [];
    let frames = 0;
    while (frames < FRAMES) {
      const now = START + frames * 16;
      jest.setSystemTime(now);
      const turn = Math.floor(frames / 45) % 4;
      gd.keys = { ArrowLeft: turn === 0, d: turn === 2, w: turn === 1, ArrowDown: turn === 3 };
      gd.input = { dx: 0.3, dy: 0 };
      gd.charging = frames % 200 > 150;
      gd.chargeStartTime = now - (frames % 200) * 4;
      if (frames % 10 === 0) {
        gd.bullets.push(...createBulletsForWeapon(random, gd.player.x, gd.player.y, ui.weaponType, ui.power, false));
      }
      // 途中で得点を足し、中ボスとボスまで進める
      if (frames === 600) ui = { ...ui, score: ui.score + 100000 };
      const played: string[] = [];
      const result = updateFrame(random, gd, ui, now, name => played.push(name));
      ui = { ...ui, ...result.uiState };
      played.forEach(name => { sounds[name] = (sounds[name] ?? 0) + 1; });
      digest.update(JSON.stringify([{ ...gd, grazedBulletIds: [...gd.grazedBulletIds] }, ui, result.event, played]));
      frames += 1;
      if (result.event !== 'none') events.push(`${frames}:${result.event}`);
      if (result.event === 'gameover' || result.event === 'ending') break;
    }
    expect({
      frames,
      events,
      sounds,
      ui,
      digest: digest.digest('hex').slice(0, 16),
      next: random(),
    }).toMatchSnapshot();
  });
});
