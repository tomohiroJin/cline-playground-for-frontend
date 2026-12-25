/**
 * 生還できる手順と最善点の探索（.docs/hyakki-20261225-01/design.md「生成と可解性の判定」）。
 * 1手の解決（turn.ts）と同じ決まりを、事前計算した表（stepTableAt）の上でたどる。
 *  - findSurvivalRoute: 御札を使わずに生還できる手順（採用条件1）
 *  - solveNight / solveBestScore: 最善点。御札を使う手（守りの身代わり、歌いながらの手）も含めて探す。
 *    1盤面の判定を100ミリ秒に収めるための絞り込みは、buildRelevantMasks と insert の説明を参照
 *
 * 気づいている妖怪は、ふつうは「手数とマス」から決まる（その時点で隣にいる妖怪）ので、状態に含めない。
 * 守りが身代わりになった直後だけは誰にも気づかれていないので、その印（quiet）を状態に持つ。
 * 送り狼は「直前の手が待機だったか」だけで決まる（位置はプレイヤーの2手前なので、隣にいるのは片方だけが待機のとき）。
 */
import { isWalkable } from './hour-board';
import type { HourBoard } from './hour-board';
import { ALL_ACTIONS } from './choices';
import { stepTableAt, toCellIndex, toSpeciesMask } from './danger';
import { BOARD_SIZE, movePosition } from './position';
import type { Position } from './position';
import { CHARM_RULES, OKAMI_LAG, SCORE } from './rules';
import { NO_CHARMS, STARTING_CHARMS } from './turn';
import type { PlayerAction } from './turn';
import { YOKAI_IDS, yokaiIndexOf } from './yokai';

const CELL_COUNT = BOARD_SIZE * BOARD_SIZE;
const NO_CELL = -1;

const toPosition = (cellIndex: number): Position => ({ x: cellIndex % BOARD_SIZE, y: Math.floor(cellIndex / BOARD_SIZE) });

const destinationOf = (position: Position, action: PlayerAction): Position =>
  action.kind === 'move' ? movePosition(position, action.direction) : position;

// 各マスから、5つの手（ALL_ACTIONS の順）で行けるマス。入れないなら NO_CELL
const buildMoveTable = (board: HourBoard): ReadonlyArray<ReadonlyArray<number>> =>
  Array.from({ length: CELL_COUNT }, (_, cellIndex) =>
    ALL_ACTIONS.map((action) => {
      const destination = destinationOf(toPosition(cellIndex), action);
      return isWalkable(board, destination) ? toCellIndex(destination) : NO_CELL;
    })
  );

// from のマスで手を終えたあと、次の手（step 手目）で to のマスに入ると、妖怪に見つかるか（送り狼は別に見る）
const isSeenAt = (board: HourBoard, step: number, from: number, to: number, isQuiet: boolean): boolean => {
  const table = stepTableAt(board, step);
  // 0手目と、守りが身代わりになった直後は、誰にも気づかれていない
  const alertedMask = isQuiet || step === 1 ? 0 : stepTableAt(board, step - 1).adjacentMask[from];
  return table.baseDanger[to] === 1 || (table.adjacentMask[to] & alertedMask) !== 0;
};

const hasOkami = (board: HourBoard): boolean => board.tsuji?.kind === 'okami';

const WAIT_INDEX = ALL_ACTIONS.findIndex((action) => action.kind === 'wait');

// step 手が済んだ状態から待機すると、送り狼に襲われるか（狼が盤面にいて、直前の手も待機だった）
const isOkamiAttack = (board: HourBoard, step: number, hasWaited: boolean, actionIndex: number): boolean =>
  hasOkami(board) && actionIndex === WAIT_INDEX && hasWaited && step >= OKAMI_LAG;

// 送り狼がいる刻だけ、直前の手が待機だったかを覚えておく
const waitedAfter = (board: HourBoard, actionIndex: number): number => (hasOkami(board) && actionIndex === WAIT_INDEX ? 1 : 0);

type Arrival = { readonly from: number; readonly action: number };

/**
 * 御札を使わずに最後まで生き延びる手順を、幅優先探索で1つ探す。無ければ undefined。
 */
export const findSurvivalRoute = (board: HourBoard): ReadonlyArray<PlayerAction> | undefined => {
  const moves = buildMoveTable(board);
  // 状態の番号 = マス × 2 + 直前の手が待機だったか
  const start = toCellIndex(board.playerStart) * 2;
  // layers[step][状態] = その手数でその状態に生きて立てるなら、そこへ来た手（ALL_ACTIONS の番号）と元の状態
  const layers: Array<Map<number, Arrival>> = [new Map([[start, { from: NO_CELL, action: -1 }]])];
  for (let step = 1; step <= board.turnLimit; step += 1) {
    const layer = new Map<number, Arrival>();
    layers[step - 1].forEach((_, from) => {
      const fromCell = from >> 1;
      const hasWaited = (from & 1) === 1;
      moves[fromCell].forEach((to, action) => {
        const key = to * 2 + waitedAfter(board, action);
        if (to === NO_CELL || layer.has(key)) return;
        if (isOkamiAttack(board, step - 1, hasWaited, action) || isSeenAt(board, step, fromCell, to, false)) return;
        layer.set(key, { from, action });
      });
    });
    if (layer.size === 0) return undefined;
    layers.push(layer);
  }

  // 最後の層のどれか1つから、来た道を逆にたどる
  const route: PlayerAction[] = [];
  let key: number = layers[board.turnLimit].keys().next().value ?? NO_CELL;
  for (let step = board.turnLimit; step >= 1; step -= 1) {
    const arrival = layers[step].get(key);
    if (arrival === undefined) return undefined;
    route.unshift(ALL_ACTIONS[arrival.action]);
    key = arrival.from;
  }
  return route;
};

const countBits = (mask: number): number => (mask === 0 ? 0 : (mask & 1) + countBits(mask >>> 1));

// その手で sighted を見覚えたときの得点（score.ts の scoreSightings と同じ決まり）
const scoreSightedMask = (sighted: number, memorized: number, streak: number): number =>
  sighted === 0
    ? 0
    : countBits(sighted & ~memorized) * SCORE.newSpecies +
      countBits(sighted & memorized) * SCORE.knownSpecies +
      (streak >= 2 ? SCORE.streakUnit * streak : 0);

export type BestScore = {
  readonly score: number;
  readonly route: ReadonlyArray<PlayerAction>;
  /** 探索で調べた状態の数（判定の重さの目安。実時間と違い、実行環境で変わらない） */
  readonly explored: number;
};

export type NightBestScore = {
  readonly score: number;
  /** 刻ごとの手順 */
  readonly routes: ReadonlyArray<ReadonlyArray<PlayerAction>>;
  readonly explored: number;
};

const SONG_ACTIONS: ReadonlyArray<PlayerAction> = ALL_ACTIONS.map((action) => ({ ...action, song: true }));

const OKAMI_BIT = 1 << yokaiIndexOf('okami');
const SPECIES_MASK_COUNT = 1 << YOKAI_IDS.length;
const CHARM_COUNT = CHARM_RULES.maxTotal + 1;
const SONG_CYCLE = CHARM_RULES.speciesPerSong;
/** 刻の変わり目を表す、手ではない印 */
const HOUR_CHANGE = -1;

/** with-charms: 襟の守り1枚から始め、もらった歌も使う。without-charms: 守りを持たず、歌も使わない */
export type CharmMode = 'with-charms' | 'without-charms';

// 盤面に出る妖怪（名簿の順のビット）
const speciesOnBoard = (board: HourBoard): number =>
  toSpeciesMask([...board.members.map((member) => member.yokai), ...(board.tsuji ? [board.tsuji.kind] : [])]);

/**
 * step 手が済んでマス cell にいるとき、まだ見覚える機会のある妖怪（この刻の残りの手番で隣に立てる妖怪と、あとの刻に出る妖怪）。
 * もう出会わない妖怪は、見覚えたかどうかを区別しなくてよい（歌のための数だけ覚えておく）。
 * 隣に立てるかどうかは、危険マスを無視して、歩けるマスだけで後ろから数える（実際より広く取るので、取りこぼさない）。
 * 戻り値は [刻][手数][マス]。
 */
const buildRelevantMasks = (boards: ReadonlyArray<HourBoard>): ReadonlyArray<ReadonlyArray<Uint16Array>> => {
  const laterHours = boards.map((_, hour) => boards.slice(hour + 1).reduce((mask, board) => mask | speciesOnBoard(board), 0));
  return boards.map((board, hour) => {
    const moves = buildMoveTable(board);
    // 送り狼は、プレイヤーの動きしだいでいつでも隣に来る
    const always = laterHours[hour] | (hasOkami(board) ? OKAMI_BIT : 0);
    const masks: Uint16Array[] = Array.from({ length: board.turnLimit + 1 }, () => new Uint16Array(CELL_COUNT).fill(always));
    for (let step = board.turnLimit - 1; step >= 0; step -= 1) {
      const { adjacentMask } = stepTableAt(board, step + 1);
      for (let cell = 0; cell < CELL_COUNT; cell += 1) {
        masks[step][cell] = moves[cell].reduce(
          (mask, to) => (to === NO_CELL ? mask : mask | adjacentMask[to] | masks[step + 1][to]),
          always
        );
      }
    }
    return masks;
  });
};

/**
 * 刻を順に通したときの最善点（夜明けまで生き延びたときの最高得点）と、その手順を1つ返す。生還できなければ undefined。
 * 見覚えた種と御札は、次の刻へ持ち越す。
 *
 * 手番ごとに、届く状態を前から順に広げる。状態は
 *   マス・見覚えた種（まだ出会う妖怪のぶんだけ）・見覚えた数を3で割った余り・襟の守り・歌・
 *   quiet（直前の手で守りが身代わりになり、誰にも気づかれていない）・waited（直前の手が待機。送り狼のいる刻だけ）
 * で、マスごとに「もう出会わない妖怪」の見覚えは区別せず、
 * 同じマス・同じ見覚え・同じ襟の守りの節どうしは、得点・連続の回数・歌の数で劣るものを捨てる（insert の説明を参照）。
 */
export const solveNight = (boards: ReadonlyArray<HourBoard>, mode: CharmMode = 'with-charms'): NightBestScore | undefined => {
  const steps = solveNightSteps(boards, mode);
  let result = steps.next();
  while (!result.done) result = steps.next();
  return result.value;
};

/** 探索を小分けにするときの、ひと区切りの大きさ（広げる状態のまとまりの数）。ひと区切りは、長くても数ミリ秒 */
const STATES_PER_SLICE = 512;

/**
 * solveNight を、小分けに進められる形にしたもの。next() を呼ぶたびに少しだけ進み、終わると結果を返す。
 * 画面を止めずに最善点を数えるために使う（答えと調べる状態の数は、solveNight と同じ）。
 */
export function* solveNightSteps(
  boards: ReadonlyArray<HourBoard>,
  mode: CharmMode = 'with-charms'
): Generator<undefined, NightBestScore | undefined, undefined> {
  const canUseCharms = mode === 'with-charms';
  const charms = canUseCharms ? STARTING_CHARMS : NO_CHARMS;
  const relevantMasks = buildRelevantMasks(boards);

  // 調べた状態（節）。親をたどると手順になる
  const nodeScore: number[] = [];
  const nodeStreak: number[] = [];
  const nodeSong: number[] = [];
  const nodeQuiet: number[] = [];
  const nodeParent: number[] = [];
  const nodeAction: number[] = [];

  // 節をまとめる鍵。歌の数と quiet は鍵に入れず、同じ鍵の節どうしで優劣を比べる
  const packKey = (cell: number, mask: number, count: number, collar: number, waited: number): number =>
    ((((cell * SPECIES_MASK_COUNT + mask) * SONG_CYCLE + count) * CHARM_COUNT + collar) << 1) | waited;

  /**
   * 同じ鍵（マス・見覚えた種・数・襟の守り・waited）の節のうち、ほかの節に劣るものは持たない。
   * 「得点」「連続の回数」「歌の数」がどれも同じか多ければ、同じ手をまねるだけで劣らない結果になる。
   * quiet（誰にも気づかれていない）は、襟の守りがもう無いときに限り、あるほうが劣らない
   * （守りが残っていると、気づかれている側だけが守りを使って、その先の比べ方が変わってしまう）。
   */
  const insert = (
    layer: Map<number, number[]>,
    key: number,
    hasCollar: boolean,
    score: number,
    streak: number,
    song: number,
    quiet: number,
    parent: number,
    action: number
  ): void => {
    const bucket = layer.get(key);
    const node = nodeScore.length;
    if (bucket === undefined) {
      layer.set(key, [node]);
    } else {
      // 速さのために、配列を作り直さず、その場で詰める
      let kept = 0;
      for (let index = 0; index < bucket.length; index += 1) {
        const other = bucket[index];
        const isSameQuiet = nodeQuiet[other] === quiet;
        if (
          nodeScore[other] >= score &&
          nodeStreak[other] >= streak &&
          nodeSong[other] >= song &&
          (isSameQuiet || (!hasCollar && nodeQuiet[other] > quiet))
        ) {
          // 劣る節は足さない（ここまでに捨てた節はない: 捨てる節があれば、この節はそれより優れている）
          return;
        }
        const isBeaten =
          score >= nodeScore[other] &&
          streak >= nodeStreak[other] &&
          song >= nodeSong[other] &&
          (isSameQuiet || (!hasCollar && quiet > nodeQuiet[other]));
        if (!isBeaten) {
          bucket[kept] = other;
          kept += 1;
        }
      }
      bucket.length = kept;
      bucket.push(node);
    }
    nodeScore.push(score);
    nodeStreak.push(streak);
    nodeSong.push(song);
    nodeQuiet.push(quiet);
    nodeParent.push(parent);
    nodeAction.push(action);
  };

  let layer = new Map<number, number[]>();
  insert(layer, packKey(toCellIndex(boards[0].playerStart), 0, 0, charms.collar, 0), charms.collar > 0, 0, 0, charms.song, 0, HOUR_CHANGE, HOUR_CHANGE);

  for (let hour = 0; hour < boards.length; hour += 1) {
    const board = boards[hour];
    const moves = buildMoveTable(board);
    const tables = Array.from({ length: board.turnLimit + 1 }, (_, step) => stepTableAt(board, step));
    const withOkami = hasOkami(board);

    for (let step = 1; step <= board.turnLimit; step += 1) {
      const next = new Map<number, number[]>();
      const { baseDanger, adjacentMask } = tables[step];
      const previousAdjacent = tables[step - 1].adjacentMask;
      const relevant = relevantMasks[hour][step];
      const bonus = step === board.turnLimit ? board.surviveBonus : 0;

      let expanded = 0;
      for (const [key, bucket] of layer) {
        expanded += 1;
        if (expanded % STATES_PER_SLICE === 0) yield undefined;
        // packKey の逆
        const waited = key & 1;
        const packed = key >>> 1;
        const collar = packed % CHARM_COUNT;
        const count = Math.floor(packed / CHARM_COUNT) % SONG_CYCLE;
        const rest = Math.floor(packed / (CHARM_COUNT * SONG_CYCLE));
        const mask = rest % SPECIES_MASK_COUNT;
        const cell = Math.floor(rest / SPECIES_MASK_COUNT);
        const songCap = CHARM_RULES.maxTotal - collar;

        for (let actionIndex = 0; actionIndex < ALL_ACTIONS.length; actionIndex += 1) {
          const to = moves[cell][actionIndex];
          if (to === NO_CELL) continue;
          const isWait = actionIndex === WAIT_INDEX;
          const nextWaited = withOkami && isWait ? 1 : 0;
          const isAttacked = withOkami && isWait && waited === 1 && step - 1 >= OKAMI_LAG;
          const isBaseDanger = baseDanger[to] === 1;
          // 0手目は、誰にも気づかれていない
          const isAlertedDanger = step > 1 && (adjacentMask[to] & previousAdjacent[cell]) !== 0;
          // 送り狼は、この手と直前の手のどちらか一方だけが待機のとき、隣にいる。見覚えるのは最初の1度だけ
          const okami = withOkami && step >= OKAMI_LAG && nextWaited !== waited && (mask & OKAMI_BIT) === 0 ? OKAMI_BIT : 0;
          const sighted = adjacentMask[to] | okami;
          const fresh = countBits(sighted & ~mask);
          const nextMask = (mask | sighted) & relevant[to];
          const nextCount = (count + fresh) % SONG_CYCLE;
          const earned = Math.floor((count + fresh) / SONG_CYCLE);
          const sightedScore = scoreSightedMask(sighted, mask, 0);
          const safeKey = packKey(to, nextMask, nextCount, collar, nextWaited);
          const foundKey = collar > 0 ? packKey(to, mask & relevant[to], count, collar - 1, nextWaited) : NO_CELL;

          for (let index = 0; index < bucket.length; index += 1) {
            const node = bucket[index];
            const song = nodeSong[node];
            // 守りが身代わりになった直後は、誰にも気づかれていない
            const isSeen = isAttacked || isBaseDanger || (nodeQuiet[node] === 0 && isAlertedDanger);
            for (let singing = 0; singing <= (canUseCharms && song > 0 ? 1 : 0); singing += 1) {
              const songLeft = song - singing;
              const action = actionIndex + singing * ALL_ACTIONS.length;
              if (isSeen && singing === 0) {
                // 見つかる手: 襟の守りが身代わりになれば続く（見覚えはない）
                if (collar > 0) insert(next, foundKey, collar > 1, nodeScore[node] + bonus, 0, songLeft, 1, node, action);
                continue;
              }
              const streak = sighted === 0 ? 0 : nodeStreak[node] + 1;
              const streakScore = sighted !== 0 && streak >= 2 ? SCORE.streakUnit * streak : 0;
              const nextSong = Math.min(songLeft + earned, Math.max(songCap, songLeft));
              insert(next, safeKey, collar > 0, nodeScore[node] + sightedScore + streakScore + bonus, streak, nextSong, 0, node, action);
            }
          }
        }
      }
      if (next.size === 0) return undefined;
      layer = next;
      yield undefined;
    }

    // 次の刻へ: 開始位置に立ち、連続は切れる。見覚えた種と御札は持ち越す
    if (hour + 1 < boards.length) {
      const entry = new Map<number, number[]>();
      const start = toCellIndex(boards[hour + 1].playerStart);
      const relevant = relevantMasks[hour + 1][0][start];
      layer.forEach((bucket, key) => {
        const packed = key >>> 1;
        const collar = packed % CHARM_COUNT;
        const count = Math.floor(packed / CHARM_COUNT) % SONG_CYCLE;
        const mask = Math.floor(packed / (CHARM_COUNT * SONG_CYCLE)) % SPECIES_MASK_COUNT;
        const entryKey = packKey(start, mask & relevant, count, collar, 0);
        bucket.forEach((node) => insert(entry, entryKey, collar > 0, nodeScore[node], 0, nodeSong[node], 0, node, HOUR_CHANGE));
      });
      layer = entry;
    }
  }

  // いちばん得点の高い節（同点なら先に見つけたもの）から、親をたどって手順にする
  let best = HOUR_CHANGE;
  layer.forEach((bucket) => {
    bucket.forEach((node) => {
      if (best === HOUR_CHANGE || nodeScore[node] > nodeScore[best]) best = node;
    });
  });
  const routes: PlayerAction[][] = boards.map(() => []);
  let hour = boards.length - 1;
  for (let node = best; nodeParent[node] !== HOUR_CHANGE; node = nodeParent[node]) {
    const action = nodeAction[node];
    if (action === HOUR_CHANGE) {
      hour -= 1;
    } else {
      routes[hour].unshift(action < ALL_ACTIONS.length ? ALL_ACTIONS[action] : SONG_ACTIONS[action - ALL_ACTIONS.length]);
    }
  }
  return { score: nodeScore[best], routes, explored: nodeScore.length };
}

/**
 * 1つの刻だけを、最初の状態（見覚えた種なし）から遊んだときの最善点と、その手順を1つ返す。生還できなければ undefined。
 */
export const solveBestScore = (board: HourBoard, mode: CharmMode = 'with-charms'): BestScore | undefined => {
  const night = solveNight([board], mode);
  return night === undefined ? undefined : { score: night.score, route: night.routes[0], explored: night.explored };
};

/**
 * 1手目から最後の手までの、手番ごとの安全なマス（入れて、誰にも気づかれていなければ危険でないマス）の数。
 */
export const countSafeCells = (board: HourBoard): ReadonlyArray<number> =>
  Array.from({ length: board.turnLimit }, (_, index) => {
    const { baseDanger } = stepTableAt(board, index + 1);
    return Array.from({ length: CELL_COUNT }, (_, cellIndex) => cellIndex).filter(
      (cellIndex) => baseDanger[cellIndex] === 0 && isWalkable(board, toPosition(cellIndex))
    ).length;
  });
