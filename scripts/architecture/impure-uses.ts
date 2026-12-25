/**
 * 乱数・時刻・コンソールを直接使っている場所を、構文木から集める。
 * 型は調べないので、`const m = Math; m.random()` のように別名へ移した使い方は見つけられない
 */
import * as ts from 'typescript';

/** import の指定を、src からの相対パスへ解決する */
type Resolve = (specifier: string) => string | undefined;

const MATH_UTILS_FILE = 'shared/utils/math-utils.ts';

/** 呼ぶと必ず Math.random を引く共通の関数。import した時点で数える */
const ALWAYS_RANDOM: readonly string[] = ['randomRange', 'randomInt', 'randomBool'];
/** 2つ目の引数で乱数を渡さないと、Math.random を引く共通の関数 */
const RANDOM_UNLESS_INJECTED: readonly string[] = ['shuffle'];

export const RANDOM_MATH_UTILS: readonly string[] = [...ALWAYS_RANDOM, ...RANDOM_UNLESS_INJECTED];

/** 直接使ってはいけない、グローバルのメンバー */
const IMPURE_MEMBERS: readonly string[] = ['Math.random', 'Date.now', 'performance.now'];
const GLOBAL_OBJECTS: readonly string[] = ['globalThis', 'window', 'self'];

/** math-utils から import した、このファイルでの名前 */
interface MathUtilsImports {
  /** `import * as m` の m */
  readonly namespaces: ReadonlySet<string>;
  /** このファイルでの名前 → 元の名前 */
  readonly functions: ReadonlyMap<string, string>;
}

/** `a.b` と `a['b']` を、持ち主とメンバー名に分ける */
const readMember = (node: ts.Node): { owner: ts.Expression; name: string } | undefined => {
  if (ts.isPropertyAccessExpression(node)) {
    return { owner: node.expression, name: node.name.text };
  }
  return ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression)
    ? { owner: node.expression, name: node.argumentExpression.text }
    : undefined;
};

/** `Math` と `globalThis.Math` から、グローバルの名前を読む。`game.performance` などは undefined */
const readGlobalName = (node: ts.Expression): string | undefined => {
  if (ts.isIdentifier(node)) {
    return node.text;
  }
  const member = readMember(node);
  return member !== undefined &&
    ts.isIdentifier(member.owner) &&
    GLOBAL_OBJECTS.includes(member.owner.text)
    ? member.name
    : undefined;
};

/** グローバルのメンバーの使用が違反なら、報告する名前を返す。console はどのメンバーでも1つにまとめる */
const toImpureName = (owner: string | undefined, name: string): string | undefined => {
  if (owner === 'console') {
    return owner;
  }
  const member = `${owner}.${name}`;
  return IMPURE_MEMBERS.includes(member) ? member : undefined;
};

/** `const { random: r } = Math` で取り出しているメンバーの名前 */
const readDestructured = ({ name, initializer }: ts.VariableDeclaration): readonly string[] => {
  if (initializer === undefined || !ts.isObjectBindingPattern(name)) {
    return [];
  }
  const owner = readGlobalName(initializer);
  return name.elements.flatMap((element) => {
    const key = element.propertyName ?? element.name;
    return ts.isIdentifier(key) ? (toImpureName(owner, key.text) ?? []) : [];
  });
};

/** 引数なしの `new Date()` と、今の時刻の文字列を返す `Date()` か */
const isCurrentDate = (node: ts.Node): boolean =>
  (ts.isNewExpression(node) &&
    readGlobalName(node.expression) === 'Date' &&
    (node.arguments?.length ?? 0) === 0) ||
  (ts.isCallExpression(node) && readGlobalName(node.expression) === 'Date');

const isUndefined = (node: ts.Expression | undefined): boolean =>
  node === undefined || (ts.isIdentifier(node) && node.text === 'undefined');

/** 乱数を渡さずに呼んでいる共通の関数の名前 */
const readUninjectedCall = (
  { expression, arguments: args }: ts.CallExpression,
  { namespaces, functions }: MathUtilsImports
): string | undefined => {
  const member = readMember(expression);
  const name = ts.isIdentifier(expression)
    ? functions.get(expression.text)
    : member !== undefined && ts.isIdentifier(member.owner) && namespaces.has(member.owner.text)
      ? member.name
      : undefined;
  return name !== undefined && RANDOM_UNLESS_INJECTED.includes(name) && isUndefined(args[1])
    ? name
    : undefined;
};

const readMathUtilsImports = (sourceFile: ts.SourceFile, resolve: Resolve): MathUtilsImports => {
  const namespaces = new Set<string>();
  const functions = new Map<string, string>();
  for (const statement of sourceFile.statements) {
    const isImport = ts.isImportDeclaration(statement);
    if (!isImport && !ts.isExportDeclaration(statement)) {
      continue;
    }
    const { moduleSpecifier } = statement;
    if (
      moduleSpecifier === undefined ||
      !ts.isStringLiteralLike(moduleSpecifier) ||
      resolve(moduleSpecifier.text) !== MATH_UTILS_FILE
    ) {
      continue;
    }
    const bindings = isImport ? statement.importClause?.namedBindings : statement.exportClause;
    if (bindings === undefined) {
      continue;
    }
    if (ts.isNamespaceImport(bindings)) {
      namespaces.add(bindings.name.text);
    } else if (ts.isNamedImports(bindings) || ts.isNamedExports(bindings)) {
      bindings.elements.forEach(({ name, propertyName }) =>
        functions.set(name.text, (propertyName ?? name).text)
      );
    }
  }
  return { namespaces, functions };
};

const readNode = (node: ts.Node, imports: MathUtilsImports): readonly (string | undefined)[] => {
  if (ts.isVariableDeclaration(node)) {
    return readDestructured(node);
  }
  if (isCurrentDate(node)) {
    return ['new Date()'];
  }
  if (ts.isCallExpression(node)) {
    return [readUninjectedCall(node, imports)];
  }
  const member = readMember(node);
  if (member === undefined) {
    return [];
  }
  const { owner, name } = member;
  const isFromMathUtils = ts.isIdentifier(owner) && imports.namespaces.has(owner.text);
  return isFromMathUtils
    ? [ALWAYS_RANDOM.includes(name) ? name : undefined]
    : [toImpureName(readGlobalName(owner), name)];
};

/** 使っているものの名前を、重複なしで返す */
export const readImpureUses = (sourceFile: ts.SourceFile, resolve: Resolve): readonly string[] => {
  const imports = readMathUtilsImports(sourceFile, resolve);
  const names = new Set<string>(
    [...imports.functions.values()].filter((name) => ALWAYS_RANDOM.includes(name))
  );
  const visit = (node: ts.Node): void => {
    readNode(node, imports).forEach((name) => {
      if (name !== undefined) {
        names.add(name);
      }
    });
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return [...names];
};
