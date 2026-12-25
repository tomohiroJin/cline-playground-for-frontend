import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { collectImportGraph, isTestFile, type ImportEdge } from '../architecture/import-graph';
import { RANDOM_MATH_UTILS } from '../architecture/impure-uses';
import { findViolations, type Violation } from '../architecture/rules';
import { compareWithExceptions, type ExceptionEntry } from '../architecture/compare-exceptions';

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

    it('テストからの型定義ファイルの参照も、拡張子を補って解決する', () => {
      expect(edgesOf({ 'a.test.ts': "import './b';", 'b.d.ts': '' })).toEqual([
        { ...edge('b.d.ts'), from: 'a.test.ts' },
      ]);
    });

    it.each([
      'import(name)',
      "import(('./b'))",
      "import('./b' as string)",
      'import(`./${name}`)',
      'require(name)',
      "require(('./b'))",
      "require('./b' as string)",
    ])('文字列リテラルでない %s は、本体では例外にし、テストでは見送る', (call) => {
      const source = `export const load = (name: string) => ${call};`;

      expect(edgesOf({ 'a.test.ts': source, 'b.ts': '' })).toEqual([]);
      expect(() => edgesOf({ 'pages/a.ts': source })).toThrow(`pages/a.ts → ${call}`);
    });

    it.each([
      "import { require } from './b';",
      "import { check as require } from './b';",
      "import require from './b';",
      "import * as require from './b';",
    ])('%s で取り込んだ require の呼び出しは import とみなさない', (source) => {
      const tree = { 'a.ts': `${source}\nrequire(1 > 0); require('./none');`, 'b.ts': '' };

      expect(edgesOf(tree)).toEqual([edge('b.ts')]);
    });

    it.each([
      'export function require(value: boolean): void {}',
      'const require = (value: boolean): void => {};',
      'const { check: [, require] } = checks;',
    ])('%s で宣言した require の呼び出しは import とみなさない', (source) => {
      expect(edgesOf({ 'a.ts': `${source}\nrequire(1 > 0);` })).toEqual([]);
    });

    it.each([
      'declare const require: (name: string) => unknown;',
      'declare function require(name: string): unknown;',
      "import { other } from 'other';",
      'const { require: other } = checks;',
      'function other(): void {}',
    ])('%s があっても、require は外から来たものとして扱う', (source) => {
      expect(() => edgesOf({ 'a.ts': `${source}\nrequire(name);` })).toThrow('a.ts → require(name)');
    });

    it.each(['js', 'jsx', 'mjs', 'cjs', 'mts', 'cts'])(
      'import を読まない .%s のファイルが src にあれば例外にする',
      (extension) => {
        expect(() => edgesOf({ [`utils/a.${extension}`]: '' })).toThrow(`utils/a.${extension}`);
      }
    );

    it.each(['test-helpers', 'b.test', 'types.d', '__mocks__/b'])(
      '本体からテスト用のファイル %s への import は例外にする',
      (name) => {
        expect(() => edgesOf({ 'a.ts': `import './${name}';`, [`${name}.ts`]: '' })).toThrow(
          `a.ts → ./${name}`
        );
      }
    );

    it('テスト同士と、テストから本体への import は集める', () => {
      expect(
        edgesOf({
          'a.test.ts': "import './test-helpers';",
          'test-helpers.ts': "import './b';",
          'b.ts': '',
        }).map(({ from, to }) => [from, to])
      ).toEqual([
        ['a.test.ts', 'test-helpers.ts'],
        ['test-helpers.ts', 'b.ts'],
      ]);
    });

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

  describe('shared-to-root', () => {
    it.each(['utils/y.ts', 'components/y.tsx', 'games.ts', 'shared-x/y.ts'])(
      'shared から %s への参照は、型だけでも違反',
      (to) => {
        const from = 'shared/utils/x.ts';
        const specifier = `../../${to.replace(/\.tsx?$/, '')}`;

        expect(
          dependencyViolationsOf({ [from]: `import type { Y } from '${specifier}';`, [to]: '' })
        ).toEqual([{ rule: 'shared-to-root', from, to }]);
      }
    );

    it('shared の中、types、外部パッケージへの参照は許す', () => {
      expect(
        dependencyViolationsOf({
          'shared/components/x.tsx': "import '../utils/y'; import '../../types/z'; import 'react';",
          'shared/utils/y.ts': '',
          'types/z.ts': '',
        })
      ).toEqual([]);
    });

    it('shared から feature への参照は shared-to-feature だけで報告する', () => {
      expect(
        dependencyViolationsOf({
          'shared/x.ts': "import '../features/a/y';",
          'features/a/y.ts': '',
        })
      ).toEqual([{ rule: 'shared-to-feature', from: 'shared/x.ts', to: 'features/a/y.ts' }]);
    });

    it('feature の中の shared フォルダには当てない', () => {
      expect(
        dependencyViolationsOf({
          'features/a/shared/x.ts': "import '../y';",
          'features/a/y.ts': '',
        })
      ).toEqual([]);
    });
  });

  describe('domain-direction', () => {
    it.each(['components', 'storage', 'styles', 'utils-x'])(
      'domain から shared/%s への参照は、feature でもルートでも違反',
      (area) => {
        const to = `shared/${area}/y.ts`;

        expect(
          dependencyViolationsOf({
            'domain/x.ts': `import '../shared/${area}/y';`,
            'features/a/domain/x.ts': `import type { Y } from '../../../shared/${area}/y';`,
            [to]: '',
          })
        ).toEqual([
          { rule: 'domain-direction', from: 'domain/x.ts', to },
          { rule: 'domain-direction', from: 'features/a/domain/x.ts', to },
        ]);
      }
    );

    it('domain から shared 直下のファイルへの参照は違反', () => {
      expect(
        dependencyViolationsOf({ 'domain/x.ts': "import '../shared/y';", 'shared/y.ts': '' })
      ).toEqual([{ rule: 'domain-direction', from: 'domain/x.ts', to: 'shared/y.ts' }]);
    });

    it('domain から shared/utils・shared/constants・types への参照は許す', () => {
      expect(
        dependencyViolationsOf({
          'features/a/domain/x.ts':
            "import '../../../shared/utils/y'; import '../../../shared/constants/y'; import '../../../types/y';",
          'shared/utils/y.ts': '',
          'shared/constants/y.ts': '',
          'types/y.ts': '',
        })
      ).toEqual([]);
    });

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
          'domain/x.ts': "import '../shared/utils/y';",
          'application/x.ts': "import '../types/z';",
          'features/a/domain/x.ts': "import '../../../shared/utils/y';",
          'features/a/presentation/x.ts': "import '../constants';",
          'features/a/constants.ts': '',
          'shared/utils/y.ts': '',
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

  describe('storage-boundary', () => {
    const FROM = 'features/a/presentation/x.tsx';

    it.each([
      ["localStorage.getItem('k');", 'localStorage'],
      ["window.localStorage.getItem('k');", 'localStorage'],
      ["globalThis?.localStorage.getItem('k');", 'localStorage'],
      ["window['localStorage'].getItem('k');", 'localStorage'],
      ['const { localStorage: s } = window;', 'localStorage'],
      ['const s = localStorage;', 'localStorage'],
      ["sessionStorage.setItem('k', '1');", 'sessionStorage'],
    ])('保存の置き場所の外で直接触ると違反: %s', (source, to) => {
      expect(dependencyViolationsOf({ [FROM]: source })).toEqual([
        { rule: 'storage-boundary', from: FROM, to },
      ]);
    });

    it.each([
      'components/x.tsx',
      'infrastructure/x.ts',
      'shared/utils/x.ts',
      'shared/storage-x/x.ts',
      'features/a/x.ts',
      'features/a/domain/x.ts',
      'features/a/application/x.ts',
      'features/a/infrastructure-x/x.ts',
      'features/a/presentation/infrastructure/x.ts',
    ])('%s で触ると違反', (from) => {
      expect(dependencyViolationsOf({ [from]: 'localStorage.clear();' })).toEqual([
        { rule: 'storage-boundary', from, to: 'localStorage' },
      ]);
    });

    it.each([
      'shared/storage/x.ts',
      'features/a/infrastructure/x.ts',
      'features/a/infrastructure/storage/x.ts',
      'features/a/presentation/x.test.tsx',
      'features/a/test-helpers/x.ts',
    ])('%s で触るのは許す', (from) => {
      expect(dependencyViolationsOf({ [from]: 'localStorage.clear();' })).toEqual([]);
    });

    it.each([
      '// localStorage に保存する',
      '/** localStorage のキー */\nexport const KEY = 1;',
      "export const text = 'localStorage';",
      'export const A = () => <p>localStorageに保存します localStorage</p>;',
    ])('コメントと文章の中の名前は違反にしない: %s', (source) => {
      expect(dependencyViolationsOf({ [FROM]: source })).toEqual([]);
    });

    it('同じファイルで何度触っても、保存の種類ごとに1件にまとめる', () => {
      const source = 'localStorage.clear(); localStorage.clear(); sessionStorage.clear();';

      expect(dependencyViolationsOf({ [FROM]: source })).toEqual([
        { rule: 'storage-boundary', from: FROM, to: 'localStorage' },
        { rule: 'storage-boundary', from: FROM, to: 'sessionStorage' },
      ]);
    });
  });

  describe('domain-purity', () => {
    const FROM = 'features/a/domain/x.ts';
    const MATH_UTILS = 'shared/utils/math-utils.ts';

    const impureNamesOf = (source: string, from = FROM): readonly (string | undefined)[] =>
      dependencyViolationsOf({ [from]: source, [MATH_UTILS]: '', 'features/a/domain/random.ts': '' })
        .filter(({ rule }) => rule === 'domain-purity')
        .map(({ to }) => to);

    it('違反は、ファイルと使ったものの組で報告する', () => {
      expect(dependencyViolationsOf({ [FROM]: 'export const x = Math.random();' })).toEqual([
        { rule: 'domain-purity', from: FROM, to: 'Math.random' },
      ]);
    });

    it.each([
      ['Math.random();', 'Math.random'],
      ['const f = (random = Math.random) => random();', 'Math.random'],
      ["Math['random']();", 'Math.random'],
      ['globalThis.Math.random();', 'Math.random'],
      ['const { random } = Math;', 'Math.random'],
      ['const { random: r } = Math;', 'Math.random'],
      ['Date.now();', 'Date.now'],
      ['const { now } = Date;', 'Date.now'],
      ['new Date();', 'new Date()'],
      ['new Date;', 'new Date()'],
      ['new globalThis.Date();', 'new Date()'],
      ['Date();', 'new Date()'],
      ['performance.now();', 'performance.now'],
      ['window.performance.now();', 'performance.now'],
      ["console.log('x');", 'console'],
      ["console?.warn('x');", 'console'],
      ["globalThis.console.error('x');", 'console'],
      ['const { info } = console;', 'console'],
    ])('乱数・時刻・コンソールを直接使うと違反: %s', (source, to) => {
      expect(impureNamesOf(source)).toEqual([to]);
    });

    it.each([
      ["import { randomRange } from '../../../shared/utils/math-utils';", 'randomRange'],
      ["import { randomInt as int } from '../../../shared/utils/math-utils';", 'randomInt'],
      ["export { randomBool } from '../../../shared/utils/math-utils';", 'randomBool'],
      ["import * as m from '../../../shared/utils/math-utils'; m.randomInt(0, 1);", 'randomInt'],
      ["import { shuffle } from '../../../shared/utils/math-utils'; shuffle([1]);", 'shuffle'],
      ["import { shuffle as s } from '../../../shared/utils/math-utils'; s([1]);", 'shuffle'],
      ["import { shuffle } from '../../../shared/utils/math-utils'; shuffle([1], undefined);", 'shuffle'],
      ["import * as m from '../../../shared/utils/math-utils'; m.shuffle([1]);", 'shuffle'],
    ])('共通の関数に乱数を引かせると違反: %s', (source, to) => {
      expect(impureNamesOf(source)).toEqual([to]);
    });

    it.each([
      "import { shuffle } from '../../../shared/utils/math-utils'; shuffle([1], random);",
      "import * as m from '../../../shared/utils/math-utils'; m.shuffle([1], random); m.clamp(1, 0, 2);",
      "import { clamp } from '../../../shared/utils/math-utils'; clamp(1, 0, 2);",
      "import { randomRange, shuffle } from './random'; randomRange(random, 0, 1); shuffle([1]);",
      'random.shuffle([1]); random.randomInt(0, 1);',
      'Math.floor(random() * 2);',
      'new Date(now); new Date(2025, 0, 1); Date.UTC(2025, 0, 1);',
      'clock.now(); game.performance.now(); panel.console.log();',
      'type R = typeof Math.random; type D = Date;',
      '// Math.random() と new Date() を使わない',
      '/** console.log・Date.now() は使わない */\nexport const KEY = 1;',
      "export const text = 'Math.random() Date.now() console.log';",
      'export const text = `new Date() performance.now()`;',
    ])('渡された値で計算するもの・コメント・文字列は違反にしない: %s', (source) => {
      expect(impureNamesOf(source)).toEqual([]);
    });

    it.each(['features/a/domain/services/x.ts', 'features/a/domain/x.tsx'])('%s は対象', (from) => {
      expect(impureNamesOf('Math.random();', from)).toEqual(['Math.random']);
    });

    it.each([
      'features/a/application/x.ts',
      'features/a/presentation/domain/x.ts',
      'features/a/domain-x/x.ts',
      'shared/utils/x.ts',
      'domain/x.ts',
      'features/a/domain/x.test.ts',
      'features/a/domain/__tests__/x.ts',
      'features/a/domain/testing/test-factories.ts',
    ])('%s は対象にしない', (from) => {
      expect(impureNamesOf('Math.random();', from)).toEqual([]);
    });

    it('同じファイルで何度使っても、使ったものごとに1件にまとめる', () => {
      expect(
        impureNamesOf('Math.random(); Math.random(); console.log(1); console.warn(2);')
      ).toEqual(['Math.random', 'console']);
    });

    it('乱数を引く共通の関数の一覧が、domain から使える実物のコードと合っている', () => {
      const shared = path.resolve(__dirname, '../../src/shared');
      const sources = ['utils', 'constants']
        .map((name) => path.join(shared, name))
        .filter((directory) => fs.existsSync(directory))
        .flatMap((directory) =>
          fs
            .readdirSync(directory, { recursive: true, encoding: 'utf-8' })
            .filter((name) => /\.tsx?$/.test(name) && !isTestFile(name))
            .map((name) => fs.readFileSync(path.join(directory, name), 'utf-8'))
        );
      const names = sources
        .map((source) => source.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''))
        .flatMap((source) => source.split(/^export (?:const|function) /m).slice(1))
        .filter((declaration) => /Math\.random|\brandom(Range|Int|Bool)\(/.test(declaration))
        .map((declaration) => /^\w+/.exec(declaration)?.[0]);

      expect(names.sort()).toEqual([...RANDOM_MATH_UTILS].sort());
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

    it('テスト用のファイルから先は、本体から参照されていてもたどらない', () => {
      const flags = { isExternal: false, isDynamic: false, isTypeOnly: false };

      expect(
        findViolations({
          files: ['a.ts', 'index.tsx', 'test-helpers.ts'],
          edges: [
            { from: 'index.tsx', to: 'test-helpers.ts', ...flags },
            { from: 'test-helpers.ts', to: 'a.ts', ...flags },
          ],
          storageAccesses: [],
          impureUses: [],
        })
      ).toEqual([{ rule: 'unreachable', from: 'a.ts' }]);
    });

    it('1つのファイルからの複数の参照を、すべてたどる', () => {
      expect(
        violationsOf({ 'index.tsx': "import './a'; import './b';", 'a.ts': '', 'b.ts': '' })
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
          'index.tsx': '',
          'a.test.ts': "import './a';",
          'a.ts': '',
          'unused.webp': '',
        })
      ).toEqual([{ rule: 'unreachable', from: 'a.ts' }]);
    });
  });

  describe('規則の境目', () => {
    /** from から to への import が1つだけある src/ を検査する */
    const violationsBetween = (from: string, to: string, isTypeOnly = false) =>
      dependencyViolationsOf({
        [from]: `import ${isTypeOnly ? 'type ' : ''}{ x } from '${path.posix
          .relative(path.posix.dirname(from), to)
          .replace(/^(?!\.)/, './')
          .replace(/\.tsx?$/, '')}';`,
        [to]: '',
      });

    it.each<[string, string, Violation['rule']]>([
      ['features/a/domain/x.ts', 'features/a/application/y.ts', 'domain-direction'],
      ['features/a/application/x.ts', 'features/a/infrastructure/y.ts', 'application-direction'],
      ['features/a/domain/x.ts', 'features/a/constants.ts', 'layer-escape'],
      ['features/a/x.ts', 'utils/y.ts', 'feature-to-root'],
    ])('型だけの import でも %s → %s は %s', (from, to, rule) => {
      expect(violationsBetween(from, to, true)).toEqual([{ rule, from, to }]);
    });

    it('domain から react の型だけの import も domain-direction', () => {
      expect(dependencyViolationsOf({ 'domain/x.ts': "import type { FC } from 'react';" })).toEqual([
        { rule: 'domain-direction', from: 'domain/x.ts', to: 'react' },
      ]);
    });

    it.each<[string, string, Violation['rule']]>([
      ['features/a/domain/x.ts', 'infrastructure/y.ts', 'feature-to-root'],
      ['features/a/domain/x.ts', 'utils/y.ts', 'feature-to-root'],
      ['features/a/application/x.ts', 'presentation/y.ts', 'feature-to-root'],
      ['domain/x.ts', 'features/a/application/y.ts', 'shared-to-feature'],
      ['application/x.ts', 'features/a/constants.ts', 'shared-to-feature'],
      ['features/a/domain/x.ts', 'features/ab/infrastructure/y.ts', 'cross-feature'],
      ['features/ab/application/x.ts', 'features/a/constants.ts', 'cross-feature'],
    ])('場所をまたぐ %s → %s は %s だけで報告する', (from, to, rule) => {
      expect(violationsBetween(from, to)).toEqual([{ rule, from, to }]);
    });

    it.each<[string, string, Violation['rule']]>([
      ['features/a/domain/x.ts', 'features/a/domains/y.ts', 'layer-escape'],
      ['features/a/domain/x.ts', 'features/a/infrastructure-x/y.ts', 'layer-escape'],
      ['features/a/application/x.ts', 'features/a/presentation-x/y.ts', 'layer-escape'],
      ['domain/x.ts', 'shared-x/y.ts', 'layer-escape'],
      ['features/a/x.ts', 'shared-x/y.ts', 'feature-to-root'],
      ['features/a/x.ts', 'types-x/y.ts', 'feature-to-root'],
      ['pages/games.ts', 'features/a/manifest.ts', 'shared-to-feature'],
      ['games.ts', 'features/a/manifest.tsx', 'shared-to-feature'],
    ])('名前の前半が同じだけの場所は別物とみなす: %s → %s は %s', (from, to, rule) => {
      expect(violationsBetween(from, to)).toEqual([{ rule, from, to }]);
    });

    it.each([
      ['features/a/domains/x.ts', 'features/a/infrastructure/y.ts'],
      ['features/a/domains/x.ts', 'features/a/constants.ts'],
      ['features/a/applications/x.ts', 'features/a/infrastructure/y.ts'],
      ['features-x/a/x.ts', 'utils/y.ts'],
      ['shared/features/a/manifest.ts', 'shared/features/a/x.ts'],
    ])('層や feature と名前の前半が同じだけの場所には規則を当てない: %s → %s', (from, to) => {
      expect(violationsBetween(from, to)).toEqual([]);
    });

    it.each(['infrastructure', 'presentation'])(
      'ルートの application から %s への参照も違反',
      (layer) => {
        expect(violationsBetween('application/x.ts', `${layer}/y.ts`)).toEqual([
          { rule: 'application-direction', from: 'application/x.ts', to: `${layer}/y.ts` },
        ]);
      }
    );

    it.each(['webp', 'png', 'jpg', 'jpeg', 'svg'])('manifest のカード画像は .%s を許す', (extension) => {
      expect(
        violationsBetween('features/a/manifest.ts', `features/a/assets/card.${extension}`)
      ).toEqual([]);
    });

    it.each([
      'features/a/assets/card.webp.ts',
      'features/a/assets/card.json',
      'features/a/ui/assets/card.webp',
      'features/a/ui/features/b/assets/card.webp',
    ])(
      'manifest から、直下の assets/ の画像でない %s への参照は違反',
      (to) => {
        expect(violationsBetween('features/a/manifest.ts', to)).toEqual([
          { rule: 'manifest-imports', from: 'features/a/manifest.ts', to },
        ]);
      }
    );

    it('ほかの feature のカード画像は manifest でも許さない', () => {
      const from = 'features/a/manifest.ts';
      const to = 'features/b/assets/card.webp';

      expect(violationsBetween(from, to)).toEqual([
        { rule: 'cross-feature', from, to },
        { rule: 'manifest-imports', from, to },
      ]);
    });

    it('外部パッケージは、名前が src のパスと同じでも src のファイルとして扱わない', () => {
      expect(
        violationsOf({
          'index.tsx': "import 'unused.ts'; import './games'; import './application/x';",
          'games.ts': "import './features/a/manifest'; import 'features/a/x';",
          'application/x.ts': "import 'infrastructure/y'; import 'utils/y';",
          'features/a/manifest.ts':
            "import 'features/a/assets/card.webp'; import type { B } from 'features/b/x';",
          'unused.ts': '',
        })
      ).toEqual([
        {
          rule: 'manifest-imports',
          from: 'features/a/manifest.ts',
          to: 'features/a/assets/card.webp',
        },
        { rule: 'unreachable', from: 'unused.ts' },
      ]);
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
        'features/a/x.ts': "import '../b/x'; import '../../utils/y'; localStorage.clear();",
        'features/b/x.ts': "import '../a/x';",
        'features/b/domain/x.ts': 'Math.random(); Date.now();',
        'utils/y.ts': '',
      });
      const graph = collectImportGraph(srcDir);
      const reversed = {
        files: [...graph.files].reverse(),
        edges: [...graph.edges].reverse(),
        storageAccesses: [...graph.storageAccesses].reverse(),
        impureUses: [...graph.impureUses].reverse(),
      };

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

  it('issue の無い planned は、どの規則の行でも invalid', () => {
    const planned: ExceptionEntry = { ...CROSS, reason: 'planned' };

    expect(compareWithExceptions([CROSS], [planned])).toEqual({
      added: [],
      stale: [],
      invalid: [planned],
    });
  });

  it('理由の無い unreachable と issue の無い planned は invalid', () => {
    const planned: ExceptionEntry = { rule: 'unreachable', from: 'b.ts', reason: 'planned' };

    expect(
      compareWithExceptions([DEAD, { rule: 'unreachable', from: 'b.ts' }], [DEAD, planned])
    ).toEqual({ added: [], stale: [], invalid: [DEAD, planned] });
  });
});
