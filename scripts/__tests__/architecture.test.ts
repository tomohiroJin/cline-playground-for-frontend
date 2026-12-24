import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { collectImportGraph, isTestFile, type ImportEdge } from '../architecture/import-graph';
import { findViolations, type Violation } from '../architecture/rules';
import { compareWithExceptions, type ExceptionEntry } from '../architecture/exceptions';

// 構造の検査のテスト。一時フォルダに小さな src/ を作って検査する

type SourceTree = Readonly<Record<string, string>>;

describe('構造の検査', () => {
  let srcDir: string;

  beforeEach(() => {
    srcDir = fs.mkdtempSync(path.join(os.tmpdir(), 'architecture-'));
  });

  afterEach(() => {
    fs.rmSync(srcDir, { recursive: true, force: true });
  });

  const writeTree = (tree: SourceTree): void =>
    Object.entries(tree).forEach(([name, content]) => {
      const file = path.join(srcDir, name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
    });

  const edgesOf = (tree: SourceTree): readonly ImportEdge[] => {
    writeTree(tree);
    return collectImportGraph(srcDir).edges;
  };

  const violationsOf = (tree: SourceTree): readonly Violation[] => {
    writeTree(tree);
    return findViolations(collectImportGraph(srcDir));
  };

  /** 到達性は別に確かめるので、依存の規則だけを見る */
  const dependencyViolationsOf = (tree: SourceTree): readonly Violation[] =>
    violationsOf(tree).filter(({ rule }) => rule !== 'unreachable');

  describe('isTestFile', () => {
    it.each([
      'App.test.tsx',
      'features/a/domain/x.test.ts',
      'declarations.d.ts',
      'setupTests.ts',
      'features/a/__tests__/builder.ts',
      'features/a/__mocks__/audio.ts',
      'features/a/__sim__/run-simulator.ts',
      'tests/render.tsx',
      'test-helpers/mock-storage.ts',
      'features/a/test-helpers.ts',
      'features/a/domain/testing/test-factories.ts',
      'features/a/presentation/art/art-test-helpers.ts',
    ])('%s はテスト用', (file) => {
      expect(isTestFile(file)).toBe(true);
    });

    it.each([
      'App.tsx',
      'features/a/test-mode.ts',
      'features/a/domain/latest-helpers.ts',
      'features/a/contests/index.ts',
      'features/a/application/simulation/run.ts',
    ])('%s は本体', (file) => {
      expect(isTestFile(file)).toBe(false);
    });
  });

  describe('collectImportGraph', () => {
    const edge = (to: string, flags: Partial<ImportEdge> = {}): ImportEdge => ({
      from: 'a.ts',
      to,
      isExternal: false,
      isDynamic: false,
      isTypeOnly: false,
      ...flags,
    });

    it.each<[string, Partial<ImportEdge>]>([
      ["import { b } from './b';", {}],
      ["import b from './b';", {}],
      ["import * as b from './b';", {}],
      ["import './b';", {}],
      ["import {} from './b';", {}],
      ["import { type B, b } from './b';", {}],
      ["import b, { type B } from './b';", {}],
      ["import type { B } from './b';", { isTypeOnly: true }],
      ["import { type B, type C } from './b';", { isTypeOnly: true }],
      ["export { b } from './b';", {}],
      ["export * from './b';", {}],
      ["export * as b from './b';", {}],
      ["export type { B } from './b';", { isTypeOnly: true }],
      ["export { type B } from './b';", { isTypeOnly: true }],
      ["const load = () => import('./b');", { isDynamic: true }],
      ["const load = () => import(/* webpackChunkName: \"B\" */ './b');", { isDynamic: true }],
      ['const load = () => import(`./b`);', { isDynamic: true }],
      ["type B = import('./b').B;", { isTypeOnly: true }],
      ["type B = typeof import('./b');", { isTypeOnly: true }],
      ["const b = require('./b');", {}],
      ["import b = require('./b');", {}],
      ["import type b = require('./b');", { isTypeOnly: true }],
    ])('%s を集める', (source, flags) => {
      expect(edgesOf({ 'a.ts': source, 'b.ts': '' })).toEqual([edge('b.ts', flags)]);
    });

    it.each([
      "// import { b } from './b';",
      "/* import('./b') */",
      "/** @type {import('./b').B} */\nexport const x = 1;",
      'const text = "import { b } from \'./b\'";',
      "const text = `require('./b')`;",
    ])('コメントと文字列の中は集めない: %s', (source) => {
      expect(edgesOf({ 'a.ts': source, 'b.ts': '' })).toEqual([]);
    });

    it.each<[string, string, string]>([
      ['拡張子の省略（.tsx）', './b', 'b.tsx'],
      ['index.ts の省略', './b', 'b/index.ts'],
      ['index.tsx の省略', './b', 'b/index.tsx'],
      ['末尾の /', './b/', 'b/index.ts'],
      ['自分のフォルダの index', '.', 'index.ts'],
      ['型定義ファイル', './b', 'b.d.ts'],
      ['点を含むファイル名', './Page.styles', 'Page.styles.ts'],
      ['画像', './assets/card.webp', 'assets/card.webp'],
      ['JSON', './data.json', 'data.json'],
    ])('%s を実在するパスへ解決する', (_label, specifier, target) => {
      expect(edgesOf({ 'a.ts': `import x from '${specifier}';`, [target]: '' })).toEqual([
        edge(target),
      ]);
    });

    it('同じ名前のファイルとフォルダがあればファイルを選び、末尾の / ならフォルダを選ぶ', () => {
      const tree = { 'b.ts': '', 'b/index.ts': '' };
      const source = "import './b'; import './b/';";

      expect(edgesOf({ ...tree, 'a.ts': source }).map(({ to }) => to)).toEqual([
        'b.ts',
        'b/index.ts',
      ]);
    });

    it('外部パッケージは書かれた名前のまま集める', () => {
      expect(edgesOf({ 'a.ts': "import 'react'; import 'react/jsx-runtime';" })).toEqual([
        edge('react', { isExternal: true }),
        edge('react/jsx-runtime', { isExternal: true }),
      ]);
    });

    it('TSX の中の import() を集める', () => {
      const tree = { 'a.tsx': "export const A = () => <b>{import('./b')}</b>;", 'b.ts': '' };

      expect(edgesOf(tree)).toEqual([{ ...edge('b.ts', { isDynamic: true }), from: 'a.tsx' }]);
    });

    it('画像を含む全ファイルを、/ 区切りの相対パスで順番に並べる', () => {
      writeTree({ 'z.ts': '', 'features/a/card.webp': '', 'B.ts': '', 'a.ts': '' });

      expect(collectImportGraph(srcDir).files).toEqual([
        'B.ts',
        'a.ts',
        'features/a/card.webp',
        'z.ts',
      ]);
    });

    it('解決できない相対 import は、ファイル名と import 先を入れた例外にする', () => {
      writeTree({ 'pages/a.ts': "import './missing';", 'pages/b.ts': "import '../gone';" });

      expect(() => collectImportGraph(srcDir)).toThrow(
        /pages\/a\.ts → \.\/missing[\s\S]*pages\/b\.ts → \.\.\/gone/
      );
    });

    it.each(['./button', './Dir/x', './Card.WEBP'])(
      '大文字小文字だけが違う %s は例外にする',
      (specifier) => {
        writeTree({
          'a.ts': `import '${specifier}';`,
          'Button.ts': '',
          'dir/x.ts': '',
          'Card.webp': '',
        });

        expect(() => collectImportGraph(srcDir)).toThrow(`a.ts → ${specifier}`);
      }
    );

    it('src の外への相対 import は例外にする', () => {
      writeTree({ 'a.ts': "import '../package.json';" });

      expect(() => collectImportGraph(srcDir)).toThrow('a.ts → ../package.json');
    });
  });

  describe('cross-feature', () => {
    const TARGET = '../b/x';

    it.each<[string, string]>([
      ['import { a } from', `import { a } from '${TARGET}';`],
      ['import type { A } from', `import type { A } from '${TARGET}';`],
      ['export { a } from', `export { a } from '${TARGET}';`],
      ['export * from', `export * from '${TARGET}';`],
      ['import() 式', `const load = () => import('${TARGET}');`],
      ["import('…').A 型", `type A = import('${TARGET}').A;`],
    ])('%s でも features 間の参照を検出する', (_label, source) => {
      expect(
        dependencyViolationsOf({ 'features/a/x.ts': source, 'features/b/x.ts': '' })
      ).toEqual([{ rule: 'cross-feature', from: 'features/a/x.ts', to: 'features/b/x.ts' }]);
    });

    it('同じ feature の中の参照は許す', () => {
      expect(
        dependencyViolationsOf({ 'features/a/x.ts': "import './ui/y';", 'features/a/ui/y.ts': '' })
      ).toEqual([]);
    });

    it('名前の前半が同じだけの feature は別の feature とみなす', () => {
      expect(
        dependencyViolationsOf({ 'features/a/x.ts': "import '../ab/x';", 'features/ab/x.ts': '' })
      ).toEqual([{ rule: 'cross-feature', from: 'features/a/x.ts', to: 'features/ab/x.ts' }]);
    });
  });

  describe('shared-to-feature', () => {
    it('features の外から feature への参照は、型だけでも違反', () => {
      expect(
        dependencyViolationsOf({
          'pages/A.tsx': "import type { A } from '../features/a/x';",
          'features/a/x.ts': '',
        })
      ).toEqual([{ rule: 'shared-to-feature', from: 'pages/A.tsx', to: 'features/a/x.ts' }]);
    });

    it('games.ts から manifest への参照は許す', () => {
      expect(
        dependencyViolationsOf({
          'games.ts': "import { manifest } from './features/a/manifest';",
          'features/a/manifest.ts': '',
        })
      ).toEqual([]);
    });

    it('games.ts でも manifest 以外への参照と、games.ts 以外から manifest への参照は違反', () => {
      expect(
        dependencyViolationsOf({
          'games.ts': "import './features/a/x'; import './features/a/ui/manifest';",
          'App.tsx': "import './features/a/manifest';",
          'features/a/x.ts': '',
          'features/a/manifest.ts': '',
          'features/a/ui/manifest.ts': '',
        })
      ).toEqual([
        { rule: 'shared-to-feature', from: 'App.tsx', to: 'features/a/manifest.ts' },
        { rule: 'shared-to-feature', from: 'games.ts', to: 'features/a/ui/manifest.ts' },
        { rule: 'shared-to-feature', from: 'games.ts', to: 'features/a/x.ts' },
      ]);
    });
  });

  describe('domain-direction', () => {
    it.each(['application', 'infrastructure', 'presentation'])(
      'feature の domain から %s への参照は違反',
      (layer) => {
        expect(
          dependencyViolationsOf({
            'features/a/domain/x.ts': `import '../${layer}/y';`,
            [`features/a/${layer}/y.ts`]: '',
          })
        ).toEqual([
          {
            rule: 'domain-direction',
            from: 'features/a/domain/x.ts',
            to: `features/a/${layer}/y.ts`,
          },
        ]);
      }
    );

    it('ルートの domain から application への参照も違反', () => {
      expect(
        dependencyViolationsOf({ 'domain/x.ts': "import '../application/y';", 'application/y.ts': '' })
      ).toEqual([{ rule: 'domain-direction', from: 'domain/x.ts', to: 'application/y.ts' }]);
    });

    it.each(['react', 'react/jsx-runtime', 'react-dom/client', 'styled-components', 'jotai/utils'])(
      'domain から %s への参照は違反',
      (name) => {
        expect(dependencyViolationsOf({ 'domain/x.ts': `import '${name}';` })).toEqual([
          { rule: 'domain-direction', from: 'domain/x.ts', to: name },
        ]);
      }
    );

    it('domain の中と、ほかの外部パッケージへの参照は許す', () => {
      expect(
        dependencyViolationsOf({
          'features/a/domain/x.ts': "import './y'; import 'react-router-dom'; import 'tone';",
          'features/a/domain/y.ts': '',
        })
      ).toEqual([]);
    });
  });

  describe('application-direction', () => {
    it.each(['infrastructure', 'presentation'])('application から %s への参照は違反', (layer) => {
      expect(
        dependencyViolationsOf({
          'features/a/application/x.ts': `import '../${layer}/y';`,
          [`features/a/${layer}/y.ts`]: '',
        })
      ).toEqual([
        {
          rule: 'application-direction',
          from: 'features/a/application/x.ts',
          to: `features/a/${layer}/y.ts`,
        },
      ]);
    });

    it('application から domain と react、外側の層から application への参照は許す', () => {
      expect(
        dependencyViolationsOf({
          'features/a/application/x.ts': "import '../domain/y'; import 'react';",
          'features/a/domain/y.ts': '',
          'features/a/infrastructure/z.ts': "import '../application/x';",
          'features/a/presentation/z.ts': "import '../application/x';",
        })
      ).toEqual([]);
    });
  });

  describe('layer-escape', () => {
    it.each(['domain', 'application'])('feature の %s から層の外への参照は違反', (layer) => {
      expect(
        dependencyViolationsOf({
          [`features/a/${layer}/x.ts`]: "import '../constants';",
          'features/a/constants.ts': '',
        })
      ).toEqual([
        { rule: 'layer-escape', from: `features/a/${layer}/x.ts`, to: 'features/a/constants.ts' },
      ]);
    });

    it('feature の中の shared/・types/ は層の外として扱う', () => {
      expect(
        dependencyViolationsOf({
          'features/a/domain/x.ts': "import '../shared/y'; import '../types/z';",
          'features/a/shared/y.ts': '',
          'features/a/types/z.ts': '',
        })
      ).toEqual([
        { rule: 'layer-escape', from: 'features/a/domain/x.ts', to: 'features/a/shared/y.ts' },
        { rule: 'layer-escape', from: 'features/a/domain/x.ts', to: 'features/a/types/z.ts' },
      ]);
    });

    it('ルートの層から utils/ への参照は違反', () => {
      expect(
        dependencyViolationsOf({ 'domain/x.ts': "import '../utils/y';", 'utils/y.ts': '' })
      ).toEqual([{ rule: 'layer-escape', from: 'domain/x.ts', to: 'utils/y.ts' }]);
    });

    it('ルートの shared/・types/ と、presentation から層の外への参照は許す', () => {
      expect(
        dependencyViolationsOf({
          'domain/x.ts': "import '../shared/y';",
          'application/x.ts': "import '../types/z';",
          'features/a/domain/x.ts': "import '../../../shared/y';",
          'features/a/presentation/x.ts': "import '../constants';",
          'features/a/constants.ts': '',
          'shared/y.ts': '',
          'types/z.ts': '',
        })
      ).toEqual([]);
    });
  });

  describe('feature-to-root', () => {
    it('feature から shared/・types/ 以外のルートへの参照は違反', () => {
      expect(
        dependencyViolationsOf({
          'features/a/x.ts': "import '../../utils/y';",
          'utils/y.ts': '',
        })
      ).toEqual([{ rule: 'feature-to-root', from: 'features/a/x.ts', to: 'utils/y.ts' }]);
    });

    it('manifest の import() が pages/ を指す間は違反', () => {
      expect(
        dependencyViolationsOf({
          'features/a/manifest.ts': "export const load = () => import('../../pages/A');",
          'pages/A.tsx': '',
        })
      ).toEqual([{ rule: 'feature-to-root', from: 'features/a/manifest.ts', to: 'pages/A.tsx' }]);
    });

    it('shared/・types/ と外部パッケージへの参照は許す', () => {
      expect(
        dependencyViolationsOf({
          'features/a/x.ts': "import '../../shared/y'; import '../../types/z'; import 'react';",
          'shared/y.ts': '',
          'types/z.ts': '',
        })
      ).toEqual([]);
    });
  });

  describe('manifest-imports', () => {
    it.each<[string, string, string]>([
      ['値の import', "import { x } from './x';", 'features/a/x.ts'],
      ['再エクスポート', "export * from './x';", 'features/a/x.ts'],
      ['外部パッケージ', "import React from 'react';", 'react'],
      ['assets の外の画像', "import x from './x.webp';", 'features/a/x.webp'],
      ['assets の中の画像以外', "import x from './assets/x';", 'features/a/assets/x.ts'],
    ])('%s は違反', (_label, source, to) => {
      expect(
        dependencyViolationsOf({
          'features/a/manifest.ts': source,
          'features/a/x.ts': '',
          'features/a/x.webp': '',
          'features/a/assets/x.ts': '',
        })
      ).toEqual([{ rule: 'manifest-imports', from: 'features/a/manifest.ts', to }]);
    });

    it('型だけの import・assets の画像・import() は許す', () => {
      expect(
        dependencyViolationsOf({
          'features/a/manifest.ts': [
            "import type { GameManifest } from '../../shared/game-manifest';",
            "import cardImage from './assets/card.webp';",
            "export const load = () => import('./presentation/Page');",
          ].join('\n'),
          'features/a/assets/card.webp': '',
          'features/a/presentation/Page.tsx': '',
          'shared/game-manifest.ts': '',
        })
      ).toEqual([]);
    });

    it('feature 直下でない manifest.ts は対象にしない', () => {
      expect(
        dependencyViolationsOf({ 'features/a/ui/manifest.ts': "import './x';", 'features/a/ui/x.ts': '' })
      ).toEqual([]);
    });
  });

  describe('unreachable', () => {
    it('どこからも参照されない本体ファイルだけを、to なしで報告する', () => {
      expect(
        violationsOf({ 'index.tsx': "import './used';", 'used.ts': '', 'unused.ts': '' })
      ).toEqual([{ rule: 'unreachable', from: 'unused.ts' }]);
    });

    it('静的・動的・型の import を続けてたどり、循環していても終わる', () => {
      expect(
        violationsOf({
          'index.tsx': "const load = () => import('./a');",
          'a.ts': "import type { B } from './b';",
          'b.ts': "type C = import('./c').C;",
          'c.ts': "export * from './a';",
        })
      ).toEqual([]);
    });

    it('互いに参照し合うだけの島は未到達', () => {
      expect(
        violationsOf({ 'index.tsx': '', 'a.ts': "import './b';", 'b.ts': "import './a';" })
      ).toEqual([
        { rule: 'unreachable', from: 'a.ts' },
        { rule: 'unreachable', from: 'b.ts' },
      ]);
    });

    it('テストからしか参照されないファイルは未到達。テスト自身と画像は報告しない', () => {
      expect(
        violationsOf({
          'index.tsx': "import './test-helpers';",
          'test-helpers.ts': "import './a';",
          'a.test.ts': "import './a';",
          'a.ts': '',
          'unused.webp': '',
        })
      ).toEqual([{ rule: 'unreachable', from: 'a.ts' }]);
    });
  });

  describe('違反のまとめ方', () => {
    it('テストファイルからの import は違反にしない', () => {
      expect(
        dependencyViolationsOf({
          'features/a/domain/x.test.ts': "import '../../b/x'; import 'react';",
          'features/b/x.ts': '',
        })
      ).toEqual([]);
    });

    it('同じ相手を何度 import しても、規則ごとに1件にまとめる', () => {
      expect(
        dependencyViolationsOf({
          'features/a/x.ts': "import { b } from '../b/x'; import type { B } from '../b/x';",
          'features/b/x.ts': '',
        })
      ).toEqual([{ rule: 'cross-feature', from: 'features/a/x.ts', to: 'features/b/x.ts' }]);
    });

    it('1つの import が複数の規則に触れれば、それぞれを報告する', () => {
      expect(
        dependencyViolationsOf({
          'features/a/manifest.ts': "import '../../pages/A'; import '../b/x';",
          'features/b/x.ts': '',
          'pages/A.tsx': '',
        })
      ).toEqual([
        { rule: 'cross-feature', from: 'features/a/manifest.ts', to: 'features/b/x.ts' },
        { rule: 'feature-to-root', from: 'features/a/manifest.ts', to: 'pages/A.tsx' },
        { rule: 'manifest-imports', from: 'features/a/manifest.ts', to: 'features/b/x.ts' },
        { rule: 'manifest-imports', from: 'features/a/manifest.ts', to: 'pages/A.tsx' },
      ]);
    });

    it('結果はグラフの並び順に左右されない', () => {
      writeTree({
        'index.tsx': '',
        'features/a/x.ts': "import '../b/x'; import '../../utils/y';",
        'features/b/x.ts': "import '../a/x';",
        'utils/y.ts': '',
      });
      const graph = collectImportGraph(srcDir);
      const reversed = { files: [...graph.files].reverse(), edges: [...graph.edges].reverse() };

      expect(findViolations(reversed)).toEqual(findViolations(graph));
    });
  });
});

describe('compareWithExceptions', () => {
  const CROSS: Violation = { rule: 'cross-feature', from: 'features/a/x.ts', to: 'features/b/x.ts' };
  const DEAD: Violation = { rule: 'unreachable', from: 'a.ts' };

  it('例外表と完全に一致すれば、すべて空になる', () => {
    const entries: ExceptionEntry[] = [
      { ...DEAD, reason: 'planned', issue: 264 },
      { rule: 'unreachable', from: 'b.ts', reason: 'dead' },
      { rule: 'unreachable', from: 'c.ts', reason: 'tool' },
      CROSS,
    ];
    const violations: Violation[] = [
      CROSS,
      DEAD,
      { rule: 'unreachable', from: 'b.ts' },
      { rule: 'unreachable', from: 'c.ts' },
    ];

    expect(compareWithExceptions(violations, entries)).toEqual({
      added: [],
      stale: [],
      invalid: [],
    });
  });

  it.each<[string, Violation]>([
    ['規則', { ...CROSS, rule: 'feature-to-root' }],
    ['from', { ...CROSS, from: 'features/a/y.ts' }],
    ['to', { ...CROSS, to: 'features/b/y.ts' }],
  ])('%s が違えば別の違反とみなし、added と stale に分ける', (_label, violation) => {
    expect(compareWithExceptions([violation], [CROSS])).toEqual({
      added: [violation],
      stale: [CROSS],
      invalid: [],
    });
  });

  it('理由の無い unreachable と issue の無い planned は invalid', () => {
    const planned: ExceptionEntry = { rule: 'unreachable', from: 'b.ts', reason: 'planned' };

    expect(
      compareWithExceptions([DEAD, { rule: 'unreachable', from: 'b.ts' }], [DEAD, planned])
    ).toEqual({ added: [], stale: [], invalid: [DEAD, planned] });
  });
});
