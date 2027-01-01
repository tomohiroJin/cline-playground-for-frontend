import { BEFORE_SOUND_SAVE } from '../domain/test-helpers/before-sound-save';
import { readMitateLog } from './play-log-storage';
import { readProgress } from './progress-storage';
import { readSoundEnabled, writeSoundEnabled } from './sound-storage';
import { STORAGE_KEY } from './storage-root';

beforeEach(() => localStorage.clear());

describe('音の入・切の保存', () => {
  it('保存が無ければ入。切・入を保存して読み戻せる', () => {
    const first = readSoundEnabled();
    writeSoundEnabled(false);
    const off = readSoundEnabled();
    writeSoundEnabled(true);

    expect([first, off, readSoundEnabled()]).toEqual([true, false, true]);
  });

  it.each(['{"sound":"off"}', '{"sound":{"enabled":"no"}}', '{壊れている'])('読めない値（%s）は、保存が無いものとして扱う', (raw) => {
    localStorage.setItem(STORAGE_KEY, raw);

    expect(readSoundEnabled()).toBe(true);
  });

  it('前の版の保存では入で始まり、切り替えても、進行と見立ての記録は変わらない', () => {
    localStorage.setItem(STORAGE_KEY, BEFORE_SOUND_SAVE);
    const before = [readSoundEnabled(), readProgress(), readMitateLog()];
    writeSoundEnabled(false);

    expect([true, readProgress(), readMitateLog()]).toEqual(before);
    expect(readMitateLog()).toHaveLength(7);
  });
});
