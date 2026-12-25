/**
 * src/ の import を構文解析で集め、実在するファイルへ解決する。
 * 保存を直接触る場所と、乱数・時刻・コンソールを直接使う場所も集める
 */
import * as fs from 'fs';
import * as path from 'path';
import * as ts from 'typescript';
import { readImpureUses } from './impure-uses';

/** パスは src からの相対で、区切りは '/'。外部パッケージの to は書かれた名前のまま */
export interface ImportEdge {
  readonly from: string;
  readonly to: string;
  readonly isExternal: boolean;
  readonly isDynamic: boolean;
  readonly isTypeOnly: boolean;
}

/** ブラウザの保存（localStorage など）を直接触っている場所 */
export interface StorageAccess {
  readonly from: string;
  /** 触っている保存の名前 */
  readonly to: string;
}

/** 乱数・時刻・コンソールを直接使っている場所 */
export interface ImpureUse {
  readonly from: string;
  /** 使っているものの名前（Math.random など） */
  readonly to: string;
}

export interface ImportGraph {
  readonly files: readonly string[];
  readonly edges: readonly ImportEdge[];
  readonly storageAccesses: readonly StorageAccess[];
  readonly impureUses: readonly ImpureUse[];
}

interface ImportReference {
  /** import 先。文字列リテラルでなければ、書かれた式 */
  readonly specifier: string;
  readonly isLiteral: boolean;
  readonly isDynamic: boolean;
  readonly isTypeOnly: boolean;
}

const TEST_FILE_PATTERNS: readonly RegExp[] = [
  /\.test\.tsx?$/,
  /\.d\.ts$/,
  /(^|\/)setupTests\.ts$/,
  /(^|\/)(__tests__|__mocks__|__sim__|tests)\//,
  // フォルダ名とファイル名の両方。art-test-helpers.ts のような接頭辞付きも含む
  /(^|[/-])test-(helpers|factories)(\/|\.tsx?$)/,
];

export const SOURCE_FILE_PATTERN = /\.tsx?$/;

/** import を読まない種類のコード。黙って見逃さないよう、src に置かれたら例外にする */
const UNSUPPORTED_SOURCE_PATTERN = /\.([cm]?js|jsx|[cm]ts)$/;

/** 省略された拡張子の候補。並びは webpack の resolve.extensions に合わせる */
const OMITTED_EXTENSIONS = ['.tsx', '.ts', '.d.ts'] as const;

/** 直接触る場所を限る、ブラウザの保存 */
const STORAGE_NAMES: readonly string[] = ['localStorage', 'sessionStorage'];

export const isTestFile = (file: string): boolean =>
  TEST_FILE_PATTERNS.some((pattern) => pattern.test(file));

/** フォルダの一覧から集めるので、ファイル名の大文字小文字は実物どおりになる */
const listFiles = (directory: string, prefix = ''): string[] =>
  fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const name = `${prefix}${entry.name}`;
    return entry.isDirectory() ? listFiles(path.join(directory, entry.name), `${name}/`) : [name];
  });

/** 名前付きの指定がすべて type 付きか（`{ type A, type B }`）。空の `{}` は含めない */
const isEverySpecifierTypeOnly = (
  elements: readonly (ts.ImportSpecifier | ts.ExportSpecifier)[]
): boolean => elements.length > 0 && elements.every(({ isTypeOnly }) => isTypeOnly);

const isTypeOnlyImport = ({ importClause }: ts.ImportDeclaration): boolean => {
  if (importClause === undefined) {
    return false;
  }
  const { phaseModifier, name, namedBindings } = importClause;
  return (
    phaseModifier === ts.SyntaxKind.TypeKeyword ||
    (name === undefined &&
      namedBindings !== undefined &&
      ts.isNamedImports(namedBindings) &&
      isEverySpecifierTypeOnly(namedBindings.elements))
  );
};

const isTypeOnlyExport = ({ isTypeOnly, exportClause }: ts.ExportDeclaration): boolean =>
  isTypeOnly ||
  (exportClause !== undefined &&
    ts.isNamedExports(exportClause) &&
    isEverySpecifierTypeOnly(exportClause.elements));

const toReference = (
  specifier: ts.Node | undefined,
  { isDynamic = false, isTypeOnly = false }: Partial<Pick<ImportReference, 'isDynamic' | 'isTypeOnly'>>
): ImportReference | undefined =>
  specifier !== undefined && ts.isStringLiteralLike(specifier)
    ? { specifier: specifier.text, isLiteral: true, isDynamic, isTypeOnly }
    : undefined;

const declaresName = (name: ts.BindingName, target: string): boolean =>
  ts.isIdentifier(name)
    ? name.text === target
    : name.elements.some(
        (element) => !ts.isOmittedExpression(element) && declaresName(element.name, target)
      );

const hasDeclareModifier = (node: ts.HasModifiers): boolean =>
  ts.getModifiers(node)?.some(({ kind }) => kind === ts.SyntaxKind.DeclareKeyword) ?? false;

/** 自前の require を宣言・import している文か。`declare` は実体が無いので数えない */
const definesRequire = (statement: ts.Statement): boolean => {
  if (ts.isImportDeclaration(statement)) {
    const { name, namedBindings } = statement.importClause ?? {};
    const elements =
      namedBindings === undefined
        ? []
        : ts.isNamedImports(namedBindings)
          ? namedBindings.elements
          : [namedBindings];
    return name?.text === 'require' || elements.some((element) => element.name.text === 'require');
  }
  if (ts.canHaveModifiers(statement) && hasDeclareModifier(statement)) {
    return false;
  }
  if (ts.isVariableStatement(statement)) {
    return statement.declarationList.declarations.some(({ name }) => declaresName(name, 'require'));
  }
  return ts.isFunctionDeclaration(statement) && statement.name?.text === 'require';
};

/** 構文木の1ノードが宣言や型の import なら、その参照先を返す */
const readDeclaration = (node: ts.Node): ImportReference | undefined => {
  if (ts.isImportDeclaration(node)) {
    return toReference(node.moduleSpecifier, { isTypeOnly: isTypeOnlyImport(node) });
  }
  if (ts.isExportDeclaration(node)) {
    return toReference(node.moduleSpecifier, { isTypeOnly: isTypeOnlyExport(node) });
  }
  if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
    return toReference(node.moduleReference.expression, { isTypeOnly: node.isTypeOnly });
  }
  if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
    return toReference(node.argument.literal, { isTypeOnly: true });
  }
  return undefined;
};

/** import() と require() の参照先を返す。文字列リテラルでない引数も、見逃さないよう返す */
const readCall = (
  node: ts.CallExpression,
  sourceFile: ts.SourceFile,
  isRequireGlobal: boolean
): ImportReference | undefined => {
  const isDynamic = node.expression.kind === ts.SyntaxKind.ImportKeyword;
  const isRequire =
    isRequireGlobal && ts.isIdentifier(node.expression) && node.expression.text === 'require';
  if (!isDynamic && !isRequire) {
    return undefined;
  }
  return (
    toReference(node.arguments[0], { isDynamic }) ?? {
      specifier: node.getText(sourceFile),
      isLiteral: false,
      isDynamic,
      isTypeOnly: false,
    }
  );
};

/** 名前（localStorage・window.localStorage など）か、window['localStorage'] の形なら、その保存の名前を返す */
const readStorageName = (node: ts.Node): string | undefined => {
  const name = ts.isElementAccessExpression(node) ? node.argumentExpression : node;
  const isName = ts.isIdentifier(name) || (name !== node && ts.isStringLiteralLike(name));
  return isName && STORAGE_NAMES.includes(name.text) ? name.text : undefined;
};

const parseFile = (srcDir: string, file: string): ts.SourceFile =>
  ts.createSourceFile(
    file,
    fs.readFileSync(path.join(srcDir, file), 'utf-8'),
    ts.ScriptTarget.Latest
  );

const readStorageNames = (sourceFile: ts.SourceFile): readonly string[] => {
  const names = new Set<string>();
  const visit = (node: ts.Node): void => {
    const name = readStorageName(node);
    if (name !== undefined) {
      names.add(name);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return [...names];
};

const readReferences = (sourceFile: ts.SourceFile): readonly ImportReference[] => {
  const isRequireGlobal = !sourceFile.statements.some(definesRequire);
  const references: ImportReference[] = [];
  const visit = (node: ts.Node): void => {
    const reference = ts.isCallExpression(node)
      ? readCall(node, sourceFile, isRequireGlobal)
      : readDeclaration(node);
    if (reference !== undefined) {
      references.push(reference);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return references;
};

const isRelative = (specifier: string): boolean => /^\.\.?(\/|$)/.test(specifier);

/** 相対 import を実在するファイルへ解決する。無ければ undefined */
const resolveRelative = (
  files: ReadonlySet<string>,
  from: string,
  specifier: string
): string | undefined => {
  const base = path.posix.join(path.posix.dirname(from), specifier).replace(/\/$/, '');
  // './'・'.'・'..' で終わる指定はフォルダだけを指す
  const isDirectoryOnly = /(^|\/)\.{0,2}$/.test(specifier);
  const asFile = [base, ...OMITTED_EXTENSIONS.map((extension) => `${base}${extension}`)];
  const asDirectory = OMITTED_EXTENSIONS.map((extension) =>
    path.posix.join(base, `index${extension}`)
  );
  return [...(isDirectoryOnly ? [] : asFile), ...asDirectory].find((file) => files.has(file));
};

/** 1つの import を辺にする。検査できない import なら、その説明を返す */
const toEdge = (
  files: ReadonlySet<string>,
  from: string,
  { specifier, isLiteral, isDynamic, isTypeOnly }: ImportReference
): ImportEdge | string | undefined => {
  if (!isLiteral) {
    return isTestFile(from)
      ? undefined
      : `${from} → ${specifier}（import 先が文字列リテラルではありません）`;
  }
  if (!isRelative(specifier)) {
    return { from, to: specifier, isExternal: true, isDynamic, isTypeOnly };
  }
  const to = resolveRelative(files, from, specifier);
  if (to === undefined) {
    return `${from} → ${specifier}（src の中に見つかりません。大文字小文字の違いも確かめてください）`;
  }
  if (isTestFile(to) && !isTestFile(from)) {
    return `${from} → ${specifier}（本体からテスト用のファイルを参照しています）`;
  }
  return { from, to, isExternal: false, isDynamic, isTypeOnly };
};

/** 検査できないファイルや import があれば、すべて並べた例外を投げる */
export const collectImportGraph = (srcDir: string): ImportGraph => {
  const files = listFiles(srcDir).sort();
  const fileSet = new Set(files);
  const edges: ImportEdge[] = [];
  const storageAccesses: StorageAccess[] = [];
  const impureUses: ImpureUse[] = [];
  const problems = files
    .filter((file) => UNSUPPORTED_SOURCE_PATTERN.test(file))
    .map((file) => `${file}（.ts / .tsx 以外のコードは検査できません）`);

  for (const from of files.filter((file) => SOURCE_FILE_PATTERN.test(file))) {
    const sourceFile = parseFile(srcDir, from);
    storageAccesses.push(...readStorageNames(sourceFile).map((to) => ({ from, to })));
    const resolve = (specifier: string): string | undefined =>
      isRelative(specifier) ? resolveRelative(fileSet, from, specifier) : undefined;
    impureUses.push(...readImpureUses(sourceFile, resolve).map((to) => ({ from, to })));
    for (const reference of readReferences(sourceFile)) {
      const result = toEdge(fileSet, from, reference);
      if (typeof result === 'string') {
        problems.push(result);
      } else if (result !== undefined) {
        edges.push(result);
      }
    }
  }

  if (problems.length > 0) {
    throw new Error(`src の import を検査できません:\n${problems.join('\n')}`);
  }
  return { files, edges, storageAccesses, impureUses };
};
