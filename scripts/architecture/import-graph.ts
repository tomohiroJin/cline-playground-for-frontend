/**
 * src/ の import を構文解析で集め、実在するファイルへ解決する
 */
import * as fs from 'fs';
import * as path from 'path';
import * as ts from 'typescript';

/** パスは src からの相対で、区切りは '/'。外部パッケージの to は書かれた名前のまま */
export interface ImportEdge {
  readonly from: string;
  readonly to: string;
  readonly isExternal: boolean;
  readonly isDynamic: boolean;
  readonly isTypeOnly: boolean;
}

export interface ImportGraph {
  readonly files: readonly string[];
  readonly edges: readonly ImportEdge[];
}

interface ImportReference {
  readonly specifier: string;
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

/** 省略された拡張子の候補。並びは webpack の resolve.extensions に合わせる */
const OMITTED_EXTENSIONS = ['.tsx', '.ts', '.d.ts'] as const;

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
  { isDynamic = false, isTypeOnly = false }: Partial<Omit<ImportReference, 'specifier'>>
): ImportReference | undefined =>
  specifier !== undefined && ts.isStringLiteralLike(specifier)
    ? { specifier: specifier.text, isDynamic, isTypeOnly }
    : undefined;

/** 構文木の1ノードが import なら、その参照先を返す */
const readReference = (node: ts.Node): ImportReference | undefined => {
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
  if (ts.isCallExpression(node)) {
    const isDynamic = node.expression.kind === ts.SyntaxKind.ImportKeyword;
    const isRequire = ts.isIdentifier(node.expression) && node.expression.text === 'require';
    return isDynamic || isRequire ? toReference(node.arguments[0], { isDynamic }) : undefined;
  }
  return undefined;
};

const readReferences = (srcDir: string, file: string): readonly ImportReference[] => {
  const text = fs.readFileSync(path.join(srcDir, file), 'utf-8');
  const references: ImportReference[] = [];
  const visit = (node: ts.Node): void => {
    const reference = readReference(node);
    if (reference !== undefined) {
      references.push(reference);
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest));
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

export const collectImportGraph = (srcDir: string): ImportGraph => {
  const files = listFiles(srcDir).sort();
  const fileSet = new Set(files);
  const unresolved: string[] = [];

  const edges = files
    .filter((file) => SOURCE_FILE_PATTERN.test(file))
    .flatMap((from) =>
      readReferences(srcDir, from).flatMap(({ specifier, isDynamic, isTypeOnly }): ImportEdge[] => {
        const isExternal = !isRelative(specifier);
        const to = isExternal ? specifier : resolveRelative(fileSet, from, specifier);
        if (to === undefined) {
          unresolved.push(`${from} → ${specifier}`);
          return [];
        }
        return [{ from, to, isExternal, isDynamic, isTypeOnly }];
      })
    );

  if (unresolved.length > 0) {
    throw new Error(
      `src の中に見つからない import があります（大文字小文字の違いも確かめてください）:\n${unresolved.join('\n')}`
    );
  }
  return { files, edges };
};
