import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { runCheck } from '../architecture/run-check';

// 検査コマンドのテスト。一時フォルダの src/ と例外表を相手に動かす

/** a.feature が b.feature を参照する違反（cross-feature）を1件だけ持つ src/ */
const VIOLATING_TREE = {
  'index.tsx': "import './games';",
  'games.ts': "import './features/a/manifest';",
  'features/a/manifest.ts': "export const load = () => import('./x');",
  'features/a/x.ts': "import '../b/y';",
  'features/b/y.ts': '',
};

const CROSS_ROW = { rule: 'cross-feature', from: 'features/a/x.ts', to: 'features/b/y.ts' };
const DEAD_ROW = { rule: 'unreachable', from: 'old.ts', reason: 'dead' };
const PLANNED_ROW = { rule: 'unreachable', from: 'soon.ts', reason: 'planned', issue: 264 };

describe('構造の検査コマンド', () => {
  let root: string;
  let srcDir: string;
  let exceptionsFile: string;
  let output: string[];

  const writeSource = (name: string, content: string): void => {
    const file = path.join(srcDir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  };

  const writeExceptions = (content: unknown): void =>
    fs.writeFileSync(
      exceptionsFile,
      typeof content === 'string' ? content : JSON.stringify(content)
    );

  const readExceptions = (): string => fs.readFileSync(exceptionsFile, 'utf-8');

  const run = (...args: string[]): number =>
    runCheck({ srcDir, exceptionsFile, args, log: (message) => output.push(message) });

  const printed = (): string => output.join('\n');

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'architecture-check-'));
    srcDir = path.join(root, 'src');
    exceptionsFile = path.join(root, 'exceptions.json');
    output = [];
    Object.entries(VIOLATING_TREE).forEach(([name, content]) => writeSource(name, content));
    writeExceptions([CROSS_ROW]);
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  describe('検査', () => {
    it('違反がすべて例外表にあれば 0 を返す', () => {
      expect(run()).toBe(0);
    });

    it('例外表に無い違反は、規則と from → to を出して 1 を返す', () => {
      writeExceptions([]);

      expect(run()).toBe(1);
      expect(printed()).toContain('cross-feature');
      expect(printed()).toContain('features/a/x.ts → features/b/y.ts');
    });

    it('例外表に無い違反には、行の形の出し方と理由を書く場所を案内する', () => {
      writeExceptions([]);

      run();
      expect(printed()).toContain('npm run check:architecture -- --json');
      expect(printed()).toContain('PR の説明');
    });

    it('解消済みの行が残っていれば、--prune を案内して 1 を返す', () => {
      writeExceptions([CROSS_ROW, DEAD_ROW]);

      expect(run()).toBe(1);
      expect(printed()).toContain('old.ts');
      expect(printed()).toContain('--prune');
    });

    it('未到達の行に理由が無ければ 1 を返す', () => {
      writeSource('old.ts', '');
      writeExceptions([CROSS_ROW, { rule: 'unreachable', from: 'old.ts' }]);

      expect(run()).toBe(1);
      expect(printed()).toContain('old.ts');
      expect(printed()).toContain('reason');
    });

    it('知らない引数は受け付けない', () => {
      expect(() => run('--prun')).toThrow('--prun');
    });
  });

  describe('例外表の読み込み', () => {
    it.each([
      ['JSON として壊れている', '[{', 'JSON'],
      ['配列でない', {}, '配列'],
      ['行がオブジェクトでない', [CROSS_ROW, 'x'], '2件目'],
      ['知らない規則', [{ ...CROSS_ROW, rule: 'cross' }], 'rule'],
      ['知らない理由', [{ ...DEAD_ROW, reason: 'later' }], 'reason'],
      ['知らない項目', [{ ...DEAD_ROW, note: 'x' }], 'note'],
      ['from が無い', [{ rule: 'unreachable', reason: 'dead' }], 'from'],
      ['依存の規則なのに to が無い', [{ rule: 'cross-feature', from: 'a.ts' }], 'to'],
      ['未到達なのに to がある', [{ ...DEAD_ROW, to: 'a.ts' }], 'to'],
      ['src/ から書いたパス', [{ ...DEAD_ROW, from: 'src/old.ts' }], 'from'],
      ['バックスラッシュのパス', [{ ...CROSS_ROW, to: 'features\\b\\y.ts' }], 'to'],
      ['相対指定のパス', [{ ...DEAD_ROW, from: './old.ts' }], 'from'],
      ['issue が整数でない', [{ ...PLANNED_ROW, issue: '264' }], 'issue'],
      ['同じ行が2つ', [DEAD_ROW, { ...DEAD_ROW, reason: 'tool' }], '重複'],
    ])('%s例外表は、直す場所を示して拒否する', (_, content, message) => {
      writeExceptions(content);

      expect(() => run()).toThrow(message);
    });

    it('拒否した行の中身をエラーに含める', () => {
      writeExceptions([CROSS_ROW, { ...DEAD_ROW, reason: 'later' }]);

      expect(() => run()).toThrow(/2件目.*old\.ts/);
    });
  });

  describe('--prune', () => {
    it('解消済みの行だけを消し、残る行の理由と Issue を保って並べ直す', () => {
      writeSource('soon.ts', '');
      writeExceptions([PLANNED_ROW, DEAD_ROW, CROSS_ROW]);

      expect(run('--prune')).toBe(0);
      expect(readExceptions()).toBe(
        `[\n${JSON.stringify(CROSS_ROW)},\n${JSON.stringify(PLANNED_ROW)}\n]\n`
      );
    });

    it('新しい違反は足さずに 1 を返す', () => {
      writeExceptions([DEAD_ROW]);

      expect(run('--prune')).toBe(1);
      expect(readExceptions()).toBe('[]\n');
      expect(printed()).toContain('features/a/x.ts → features/b/y.ts');
    });

    it('解消済みの行が無ければ、例外表を書き換えない', () => {
      const before = readExceptions();

      expect(run('--prune')).toBe(0);
      expect(readExceptions()).toBe(before);
    });

    it('import を集められなければ、例外表を書き換えない', () => {
      writeExceptions([CROSS_ROW, DEAD_ROW]);
      const before = readExceptions();
      writeSource('broken.ts', "import './missing';");

      expect(() => run('--prune')).toThrow('./missing');
      expect(readExceptions()).toBe(before);
    });
  });

  describe('--json', () => {
    it('--prune と同時に指定すると、例外表を書き換えずに 1 を返す', () => {
      writeExceptions([CROSS_ROW, DEAD_ROW]);
      const before = readExceptions();

      expect(run('--json', '--prune')).toBe(1);
      expect(printed()).toContain('同時に指定できません');
      expect(readExceptions()).toBe(before);
    });

    it('今の違反を例外表の書式で出して 0 を返し、例外表は読まない', () => {
      writeExceptions('[{');

      expect(run('--json')).toBe(0);
      expect(JSON.parse(printed())).toEqual([CROSS_ROW]);
    });
  });
});
