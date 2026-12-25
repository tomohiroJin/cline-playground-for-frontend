import * as fs from 'fs';
import * as path from 'path';
import { GAMES } from './games';

/** 音を鳴らす仕組み（Web Audio か Tone.js）を使っているか */
const AUDIO_PATTERN = /\bAudioContext\b|from 'tone'/;

/** ゲームの本体コードを再帰的に集める（テストは除く） */
const listSources = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : listSources(full);
    return /\.tsx?$/.test(entry.name) && !entry.name.includes('.test.') ? [full] : [];
  });

describe('音の注意書き', () => {
  it.each(GAMES.map((game) => [game.id, game.notice.hasAudio] as const))(
    '%s の注意書きが、音を鳴らすコードの有無と一致する',
    (id, hasAudio) => {
      const usesAudio = listSources(path.join(__dirname, 'features', id)).some((file) =>
        AUDIO_PATTERN.test(fs.readFileSync(file, 'utf8'))
      );
      expect(hasAudio).toBe(usesAudio);
    }
  );
});
