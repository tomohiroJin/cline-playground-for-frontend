import * as fs from 'fs';
import * as path from 'path';
import { GAMES } from './games';

/**
 * 繰り返しの点滅を作るコードがあるか
 *
 * - `blink` という名前（点灯と消灯の切り替え。フォント名の BlinkMacSystemFont は除く）
 * - `steps(1)` のアニメーション（途中の明るさが無い点滅）
 * - `pulse` という名前の、繰り返す明滅
 *
 * 1回だけの光は含めない。名前に頼る検査なので、別の名前で点滅を足したときは、このパターンにも足す。
 */
const FLASHING_PATTERN = /blink(?!MacSystemFont)|steps\(1\b|pulse\b[^;\n]*\b(infinite|alternate)\b/i;

/** ゲームの本体コードを再帰的に集める（テストは除く） */
const listSources = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : listSources(full);
    return /\.tsx?$/.test(entry.name) && !entry.name.includes('.test.') ? [full] : [];
  });

describe('点滅の注意書き', () => {
  it.each(GAMES.map((game) => [game.id, game.notice.hasFlashing] as const))(
    '%s の注意書きが、繰り返し点滅するコードの有無と一致する',
    (id, hasFlashing) => {
      const flashes = listSources(path.join(__dirname, 'features', id)).some((file) =>
        FLASHING_PATTERN.test(fs.readFileSync(file, 'utf8'))
      );
      expect(hasFlashing).toBe(flashes);
    }
  );
});
