/**
 * 依存の規則・保存を直接触る場所・domain の乱数と時刻・入口から届かないファイルの検査
 */
import { CARD_IMAGE_EXTENSIONS } from '../card-image';
import {
  isTestFile,
  SOURCE_FILE_PATTERN,
  type ImportEdge,
  type ImportGraph,
  type ImpureUse,
  type StorageAccess,
} from './import-graph';

export type RuleId =
  | 'cross-feature'
  | 'shared-to-feature'
  | 'shared-to-root'
  | 'domain-direction'
  | 'application-direction'
  | 'layer-escape'
  | 'feature-to-root'
  | 'manifest-imports'
  | 'storage-boundary'
  | 'domain-purity'
  | 'unreachable';

export interface Violation {
  readonly rule: RuleId;
  readonly from: string;
  readonly to?: string;
}

/** ファイルの置き場所。feature はルートのファイルなら undefined、area は置き場所の直下の名前 */
interface Location {
  readonly feature: string | undefined;
  readonly area: string;
}

type EdgeRule = (edge: ImportEdge, from: Location, to: Location) => boolean;

const ENTRY_FILE = 'index.tsx';
const REGISTRY_FILE = 'games.ts';
const MANIFEST_PATTERN = /^features\/[^/]+\/manifest\.ts$/;
const CARD_IMAGE_PATTERN = new RegExp(
  `^features/[^/]+/assets/.+\\.(${CARD_IMAGE_EXTENSIONS.join('|')})$`
);

const LAYERS: readonly string[] = ['domain', 'application', 'infrastructure', 'presentation'];
const INNER_LAYERS: readonly string[] = ['domain', 'application'];
/** どこからでも参照してよいルートのフォルダ */
const COMMON_AREAS: readonly string[] = ['shared', 'types'];
/** 共通のコードのうち、画面部品や保存を含まず domain から参照してよいもの */
const SHARED_FOR_DOMAIN_PATTERN = /^shared\/(utils|constants)\//;
/** 保存（localStorage など）を直接触ってよい場所 */
const STORAGE_OWNER_PATTERN = /^(features\/[^/]+\/infrastructure|shared\/storage)\//;
const PACKAGES_FORBIDDEN_IN_DOMAIN: readonly string[] = [
  'react',
  'react-dom',
  'styled-components',
  'jotai',
];

const locate = (file: string): Location => {
  const [first, second, third = ''] = file.split('/');
  return first === 'features' ? { feature: second, area: third } : { feature: undefined, area: first };
};

const isForbiddenInDomain = (specifier: string): boolean =>
  PACKAGES_FORBIDDEN_IN_DOMAIN.some(
    (name) => specifier === name || specifier.startsWith(`${name}/`)
  );

/** from と同じ場所（同じ feature、またはルート同士）の、指定したフォルダへの参照か */
const pointsToSiblingArea = (
  { isExternal }: ImportEdge,
  from: Location,
  to: Location,
  areas: readonly string[]
): boolean => !isExternal && from.feature === to.feature && areas.includes(to.area);

type EdgeRuleId = Exclude<RuleId, 'storage-boundary' | 'domain-purity' | 'unreachable'>;

const EDGE_RULES: Readonly<Record<EdgeRuleId, EdgeRule>> = {
  'cross-feature': ({ isExternal }, from, to) =>
    !isExternal &&
    from.feature !== undefined &&
    to.feature !== undefined &&
    from.feature !== to.feature,

  'shared-to-feature': (edge, from, to) =>
    !edge.isExternal &&
    from.feature === undefined &&
    to.feature !== undefined &&
    !(edge.from === REGISTRY_FILE && MANIFEST_PATTERN.test(edge.to)),

  'shared-to-root': ({ isExternal }, from, to) =>
    !isExternal &&
    from.feature === undefined &&
    from.area === 'shared' &&
    to.feature === undefined &&
    !COMMON_AREAS.includes(to.area),

  'domain-direction': (edge, from, to) =>
    from.area === 'domain' &&
    (edge.isExternal
      ? isForbiddenInDomain(edge.to)
      : pointsToSiblingArea(edge, from, to, ['application', 'infrastructure', 'presentation']) ||
        (to.feature === undefined &&
          to.area === 'shared' &&
          !SHARED_FOR_DOMAIN_PATTERN.test(edge.to))),

  'application-direction': (edge, from, to) =>
    from.area === 'application' &&
    pointsToSiblingArea(edge, from, to, ['infrastructure', 'presentation']),

  'layer-escape': ({ isExternal }, from, to) =>
    !isExternal &&
    INNER_LAYERS.includes(from.area) &&
    from.feature === to.feature &&
    !LAYERS.includes(to.area) &&
    !(to.feature === undefined && COMMON_AREAS.includes(to.area)),

  'feature-to-root': ({ isExternal }, from, to) =>
    !isExternal &&
    from.feature !== undefined &&
    to.feature === undefined &&
    !COMMON_AREAS.includes(to.area),

  'manifest-imports': (edge, from, to) =>
    MANIFEST_PATTERN.test(edge.from) &&
    !edge.isDynamic &&
    !edge.isTypeOnly &&
    !(!edge.isExternal && from.feature === to.feature && CARD_IMAGE_PATTERN.test(edge.to)),
};

const EDGE_RULE_ENTRIES = Object.entries(EDGE_RULES) as [RuleId, EdgeRule][];

export const RULE_IDS: readonly RuleId[] = [
  ...EDGE_RULE_ENTRIES.map(([rule]) => rule),
  'storage-boundary',
  'domain-purity',
  'unreachable',
];

const findEdgeViolations = (edges: readonly ImportEdge[]): Violation[] =>
  edges.flatMap((edge) => {
    const from = locate(edge.from);
    const to = locate(edge.to);
    return EDGE_RULE_ENTRIES.filter(([, isViolation]) => isViolation(edge, from, to)).map(
      ([rule]): Violation => ({ rule, from: edge.from, to: edge.to })
    );
  });

const findStorageViolations = (accesses: readonly StorageAccess[]): Violation[] =>
  accesses
    .filter(({ from }) => !isTestFile(from) && !STORAGE_OWNER_PATTERN.test(from))
    .map(({ from, to }) => ({ rule: 'storage-boundary', from, to }));

/** 乱数・時刻は引数で受け取り、コンソールへの出力は外側の層に任せる */
const findPurityViolations = (uses: readonly ImpureUse[]): Violation[] =>
  uses
    .filter(({ from }) => {
      const { feature, area } = locate(from);
      return feature !== undefined && area === 'domain' && !isTestFile(from);
    })
    .map(({ from, to }) => ({ rule: 'domain-purity', from, to }));

/** edges は本体ファイルからの import だけを渡す（テスト経由では届いたことにしない） */
const findUnreachable = (
  files: readonly string[],
  edges: readonly ImportEdge[]
): Violation[] => {
  const targets = new Map<string, string[]>();
  edges
    .filter(({ isExternal }) => !isExternal)
    .forEach(({ from, to }) => targets.set(from, [...(targets.get(from) ?? []), to]));

  // Set は反復中に追加した要素もたどる
  const reached = new Set([ENTRY_FILE]);
  for (const file of reached) {
    targets.get(file)?.forEach((target) => reached.add(target));
  }
  return files
    .filter((file) => SOURCE_FILE_PATTERN.test(file) && !isTestFile(file) && !reached.has(file))
    .map((from) => ({ rule: 'unreachable', from }));
};

/** 例外表との照合にも使う、違反を見分ける鍵 */
export const violationKey = ({ rule, from, to = '' }: Violation): string =>
  [rule, from, to].join('\n');

/** 規則・from・to の順に並べ、同じ組は1件にまとめて返す */
export const findViolations = (graph: ImportGraph): readonly Violation[] => {
  const bodyEdges = graph.edges.filter(({ from }) => !isTestFile(from));
  const violations = [
    ...findEdgeViolations(bodyEdges),
    ...findStorageViolations(graph.storageAccesses),
    ...findPurityViolations(graph.impureUses),
    ...findUnreachable(graph.files, bodyEdges),
  ];
  const byKey = new Map(violations.map((violation) => [violationKey(violation), violation]));
  return [...byKey.keys()].sort().flatMap((key) => byKey.get(key) ?? []);
};
