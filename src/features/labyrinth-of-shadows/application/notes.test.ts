import { createAudioPortStub } from '../test-helpers/audio-port-stub';
import { GAME_BALANCE } from '../domain/constants';
import { GameStateBuilder } from '../test-helpers/game-state-builder';
import { createAdvanceGame, type TickInput } from './game-tick';

const audio = createAudioPortStub();
const advance = createAdvanceGame(audio);
const IDLE: TickInput = {
  left: false, right: false, forward: false, backward: false, hide: false, sprint: false, throwStone: false,
};

describe('手記を拾う', () => {
  test('近くを通ると1回だけ拾い、番号を知らせて音を鳴らす。得点も増える', () => {
    const g = GameStateBuilder.create().build();
    g.notes = [{ id: 3, x: Math.floor(g.player.x), y: Math.floor(g.player.y), got: false }];

    expect(advance(g, 16, IDLE).noteFound).toBe(3);
    expect(g.notes[0].got).toBe(true);
    expect(audio.play).toHaveBeenCalledWith('note', expect.any(Number));
    expect(g.score).toBe(GAME_BALANCE.scoring.NOTE_BONUS);
    expect(advance(g, 16, IDLE).noteFound).toBeUndefined();
  });

  test('離れていれば拾わない', () => {
    const g = GameStateBuilder.create().build();
    g.notes = [{ id: 0, x: Math.floor(g.player.x) + 2, y: Math.floor(g.player.y), got: false }];
    expect(advance(g, 16, IDLE).noteFound).toBeUndefined();
  });
});
