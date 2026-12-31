// campaign-progress.ts の単体テスト

import {
  createInitialProgress,
  chooseBranch,
  getBestRecord,
  getRecords,
  isStageUnlocked,
  unlockNextStage,
  updateBestRecord,
  isCampaignCompleted,
  resetProgress,
} from './campaign-progress';

describe('createInitialProgress', () => {
  it('全ステージ未クリア・ステージ 1 のみアンロック状態を返す', () => {
    const p = createInitialProgress();
    expect(p.highestUnlocked).toBe(1);
    expect(p.records[1].rank).toBe('NONE');
    expect(p.records[8].rank).toBe('NONE');
    expect(p.records[1].bestTimeSec).toBeUndefined();
  });
});

describe('unlockNextStage', () => {
  it('ステージ N をクリアするとステージ N+1 が解放される', () => {
    const p = createInitialProgress();
    const next = unlockNextStage(p, 1);
    expect(next.highestUnlocked).toBe(2);
  });

  it('既に解放されている場合は変化しない', () => {
    const p = unlockNextStage(createInitialProgress(), 1);
    const sameAgain = unlockNextStage(p, 1);
    expect(sameAgain.highestUnlocked).toBe(2);
  });

  it('ステージ 8 をクリアしても 9 は無いので 8 で頭打ち', () => {
    let p = createInitialProgress();
    for (let i = 1; i <= 7; i++) {
      p = unlockNextStage(p, i as 1 | 2 | 3 | 4 | 5 | 6 | 7);
    }
    p = unlockNextStage(p, 8);
    expect(p.highestUnlocked).toBe(8);
  });
});

describe('updateBestRecord', () => {
  it('未クリア状態に新記録を設定すると登録される', () => {
    const p = createInitialProgress();
    const updated = updateBestRecord(p, 1, { bestTimeSec: 60, rank: 'SILVER' });
    expect(updated.records[1].bestTimeSec).toBe(60);
    expect(updated.records[1].rank).toBe('SILVER');
  });

  it('より速いタイムなら更新される', () => {
    const p = updateBestRecord(createInitialProgress(), 1, { bestTimeSec: 60, rank: 'SILVER' });
    const updated = updateBestRecord(p, 1, { bestTimeSec: 50, rank: 'GOLD' });
    expect(updated.records[1].bestTimeSec).toBe(50);
    expect(updated.records[1].rank).toBe('GOLD');
  });

  it('遅いタイムでは更新されない', () => {
    const p = updateBestRecord(createInitialProgress(), 1, { bestTimeSec: 50, rank: 'GOLD' });
    const updated = updateBestRecord(p, 1, { bestTimeSec: 60, rank: 'SILVER' });
    expect(updated.records[1].bestTimeSec).toBe(50);
    expect(updated.records[1].rank).toBe('GOLD');
  });

  it('同じタイムでは更新されない（既存を尊重）', () => {
    const p = updateBestRecord(createInitialProgress(), 1, { bestTimeSec: 50, rank: 'GOLD' });
    const updated = updateBestRecord(p, 1, { bestTimeSec: 50, rank: 'GOLD' });
    expect(updated.records[1].bestTimeSec).toBe(50);
  });

  it('基準が厳しくなった後に速いタイムを出しても、取ったランクは下がらない', () => {
    const p = updateBestRecord(createInitialProgress(), 1, { bestTimeSec: 14.2, rank: 'GOLD' });
    const updated = updateBestRecord(p, 1, { bestTimeSec: 13, rank: 'SILVER' });
    expect(updated.records[1]).toMatchObject({ bestTimeSec: 13, rank: 'GOLD' });
  });

  it('ルートごとのランクも下がらず、遅いタイムで良いランクを取ればランクだけ上がる', () => {
    let p = updateBestRecord(createInitialProgress(), 3, { bestTimeSec: 50, rank: 'GOLD', chosenBranch: 'a' });
    p = updateBestRecord(p, 3, { bestTimeSec: 24, rank: 'SILVER', chosenBranch: 'a' });
    expect(getBestRecord(p.records[3], 'a')).toEqual({ bestTimeSec: 24, rank: 'GOLD' });

    p = updateBestRecord(createInitialProgress(), 3, { bestTimeSec: 24, rank: 'SILVER', chosenBranch: 'b' });
    p = updateBestRecord(p, 3, { bestTimeSec: 25, rank: 'GOLD', chosenBranch: 'a' });
    expect(getBestRecord(p.records[3])).toEqual({ bestTimeSec: 24, rank: 'GOLD' });
  });

  it('chosenBranch も保存できる', () => {
    const p = createInitialProgress();
    const updated = updateBestRecord(p, 3, { bestTimeSec: 70, rank: 'BRONZE', chosenBranch: 'b' });
    expect(updated.records[3].chosenBranch).toBe('b');
  });
});

describe('ルートごとの記録', () => {
  it('a と b のベストを別々に残し、全体のベストは速い方になる', () => {
    let p = updateBestRecord(createInitialProgress(), 3, { bestTimeSec: 90, rank: 'SILVER', chosenBranch: 'a' });
    p = updateBestRecord(p, 3, { bestTimeSec: 70, rank: 'GOLD', chosenBranch: 'b' });
    p = updateBestRecord(p, 3, { bestTimeSec: 80, rank: 'GOLD', chosenBranch: 'a' });

    expect(getBestRecord(p.records[3], 'a')).toEqual({ bestTimeSec: 80, rank: 'GOLD' });
    expect(getBestRecord(p.records[3], 'b')).toEqual({ bestTimeSec: 70, rank: 'GOLD' });
    expect(getBestRecord(p.records[3])).toEqual({ bestTimeSec: 70, rank: 'GOLD' });
  });

  it('全体のベストより遅くても、選んだルートとそのルートのベストは残る', () => {
    let p = updateBestRecord(createInitialProgress(), 3, { bestTimeSec: 50, rank: 'GOLD', chosenBranch: 'a' });
    p = updateBestRecord(p, 3, { bestTimeSec: 100, rank: 'SILVER', chosenBranch: 'b' });

    expect(p.records[3]).toMatchObject({ bestTimeSec: 50, rank: 'GOLD', chosenBranch: 'b' });
    expect(getBestRecord(p.records[3], 'b')?.bestTimeSec).toBe(100);
  });

  it('走っていないルートの記録は無い', () => {
    const p = updateBestRecord(createInitialProgress(), 3, { bestTimeSec: 50, rank: 'GOLD', chosenBranch: 'a' });
    expect(getBestRecord(p.records[3], 'b')).toBeUndefined();
    expect(getBestRecord(createInitialProgress().records[3])).toBeUndefined();
  });

  it('クリアする前でも、選んだルートを残せる', () => {
    const p = chooseBranch(createInitialProgress(), 5, 'b');
    expect(p.records[5]).toEqual({ rank: 'NONE', chosenBranch: 'b' });
  });
});

describe('HARD の記録', () => {
  const completeNormal = () => updateBestRecord(
    unlockNextStage(createInitialProgress(), 7), 8, { bestTimeSec: 50, rank: 'GOLD' });

  it('NORMAL の記録とは別に残る', () => {
    const p = updateBestRecord(completeNormal(), 8, { bestTimeSec: 40, rank: 'SILVER' }, 'HARD');
    expect(getRecords(p, 'NORMAL')[8].bestTimeSec).toBe(50);
    expect(getRecords(p, 'HARD')[8].bestTimeSec).toBe(40);
  });

  it('全ステージをクリアするまでは1つも選べず、クリアすると全ステージを選べる', () => {
    const before = unlockNextStage(createInitialProgress(), 7);
    expect(isStageUnlocked(before, 1, 'HARD')).toBe(false);
    expect(isStageUnlocked(before, 8, 'NORMAL')).toBe(true);
    expect(isStageUnlocked(completeNormal(), 1, 'HARD')).toBe(true);
    expect(isStageUnlocked(completeNormal(), 8, 'HARD')).toBe(true);
  });

  it('HARD の全クリアは、8ステージすべてに記録があること', () => {
    let p = completeNormal();
    for (const id of [8, 7, 6, 5, 4, 3, 2] as const) {
      p = updateBestRecord(p, id, { bestTimeSec: 50, rank: 'GOLD' }, 'HARD');
    }
    expect(isCampaignCompleted(p, 'HARD')).toBe(false);
    p = updateBestRecord(p, 1, { bestTimeSec: 50, rank: 'GOLD' }, 'HARD');
    expect(isCampaignCompleted(p, 'HARD')).toBe(true);
  });
});

describe('isCampaignCompleted', () => {
  it('ステージ 8 が未クリアなら false', () => {
    expect(isCampaignCompleted(createInitialProgress())).toBe(false);
  });

  it('highestUnlocked が 8 でもステージ 8 のランクが NONE なら false', () => {
    let p = createInitialProgress();
    for (let i = 1; i <= 7; i++) {
      p = unlockNextStage(p, i as 1 | 2 | 3 | 4 | 5 | 6 | 7);
    }
    p = unlockNextStage(p, 8);
    expect(isCampaignCompleted(p)).toBe(false);
  });

  it('ステージ 8 にランクが付いていれば true', () => {
    let p = createInitialProgress();
    for (let i = 1; i <= 7; i++) {
      p = unlockNextStage(p, i as 1 | 2 | 3 | 4 | 5 | 6 | 7);
    }
    p = unlockNextStage(p, 8);
    p = updateBestRecord(p, 8, { bestTimeSec: 50, rank: 'GOLD' });
    expect(isCampaignCompleted(p)).toBe(true);
  });
});

describe('resetProgress', () => {
  it('createInitialProgress と同じ状態を返す', () => {
    expect(resetProgress()).toEqual(createInitialProgress());
  });
});
