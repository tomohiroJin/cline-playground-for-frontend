import {
  calculateCameraOrigin,
  calculateTileSize,
  calculateViewport,
  getCanvasSize,
  getViewportTiles,
  VIEWPORT_CONFIG,
} from './viewport-service';

describe('calculateCameraOrigin', () => {
  const mapW = 40;
  const mapH = 40;

  it('整数タイル位置では calculateViewport の原点と一致する', () => {
    const center = { x: 20, y: 20 };
    const viewport = calculateViewport(center, mapW, mapH, 48);
    const origin = calculateCameraOrigin(center, mapW, mapH);
    expect(origin.x).toBe(viewport.x);
    expect(origin.y).toBe(viewport.y);
  });

  it('小数タイル位置では小数の原点を返す（滑らかな追従）', () => {
    const origin = calculateCameraOrigin({ x: 20.5, y: 20 }, mapW, mapH);
    const originNext = calculateCameraOrigin({ x: 21, y: 20 }, mapW, mapH);
    expect(origin.x).toBeGreaterThan(calculateCameraOrigin({ x: 20, y: 20 }, mapW, mapH).x);
    expect(origin.x).toBeLessThan(originNext.x);
  });

  it('マップ左上端でクランプする', () => {
    const origin = calculateCameraOrigin({ x: 0.5, y: 0.5 }, mapW, mapH);
    expect(origin.x).toBe(0);
    expect(origin.y).toBe(0);
  });

  it('マップ右下端でクランプする', () => {
    const origin = calculateCameraOrigin({ x: 39.5, y: 39.5 }, mapW, mapH);
    expect(origin.x).toBe(mapW - VIEWPORT_CONFIG.tilesX);
    expect(origin.y).toBe(mapH - VIEWPORT_CONFIG.tilesY);
  });

  it('ビューポートよりマップが小さい場合は 0 に固定する', () => {
    const origin = calculateCameraOrigin({ x: 3, y: 3 }, 10, 8);
    expect(origin).toEqual({ x: 0, y: 0 });
  });
});

describe('calculateTileSize と getCanvasSize', () => {
  describe('calculateTileSize の計算精度', () => {
    it('フルHD PCで正しいタイルサイズを計算する', () => {
      const tileSize = calculateTileSize(1880, 1020);
      expect(tileSize).toBe(92);
    });

    it('MacBook Air で正しいタイルサイズを計算する', () => {
      const tileSize = calculateTileSize(1400, 840);
      expect(tileSize).toBe(76);
    });

    it('iPad で正しいタイルサイズを計算する', () => {
      const tileSize = calculateTileSize(984, 708);
      expect(tileSize).toBe(64);
    });

    it('モバイルではminTileSizeでクランプされる', () => {
      const tileSize = calculateTileSize(370, 780);
      // min(370/15, 780/11) = min(24.6, 70.9) = 24 -> クランプ 32
      expect(tileSize).toBe(32);
    });

    it('常に整数値を返す', () => {
      const testCases = [
        { w: 1000, h: 700 },
        { w: 1234, h: 567 },
        { w: 800, h: 600 },
        { w: 1920, h: 1080 },
      ];
      for (const { w, h } of testCases) {
        const tileSize = calculateTileSize(w, h);
        expect(Number.isInteger(tileSize)).toBe(true);
      }
    });
  });

  describe('minTileSize / maxTileSize のクランプ', () => {
    it('小さい領域では minTileSize が適用される', () => {
      const tileSize = calculateTileSize(100, 100);
      expect(tileSize).toBe(VIEWPORT_CONFIG.minTileSize);
    });

    it('大きい領域では maxTileSize が適用される', () => {
      const tileSize = calculateTileSize(5000, 5000);
      expect(tileSize).toBe(VIEWPORT_CONFIG.maxTileSize);
    });

    it('ちょうど minTileSize の境界値', () => {
      // tilesX=15, tilesY=11, minTileSize=32
      // 15*32=480, 11*32=352 → これ以下ならクランプ
      const tileSize = calculateTileSize(480, 352);
      expect(tileSize).toBe(32);
    });

    it('ちょうど maxTileSize の境界値', () => {
      // tilesX=15, tilesY=11, maxTileSize=128
      // 15*128=1920, 11*128=1408 → これ以上ならクランプ
      const tileSize = calculateTileSize(1920, 1408);
      expect(tileSize).toBe(128);
    });
  });

  describe('getCanvasSize の整合性', () => {
    it('タイルサイズとタイル数の積がキャンバスサイズとなる', () => {
      const tileSizes = [32, 48, 64, 76, 92, 128];
      for (const ts of tileSizes) {
        const { width, height } = getCanvasSize(ts);
        expect(width).toBe(VIEWPORT_CONFIG.tilesX * ts);
        expect(height).toBe(VIEWPORT_CONFIG.tilesY * ts);
      }
    });

    it('calculateTileSize の結果を getCanvasSize に渡して整合性がとれる', () => {
      const testCases = [
        { w: 1880, h: 1020 },
        { w: 984, h: 708 },
        { w: 370, h: 780 },
      ];
      for (const { w, h } of testCases) {
        const tileSize = calculateTileSize(w, h);
        const { width, height } = getCanvasSize(tileSize);
        // キャンバスサイズはタイル数 × タイルサイズ
        expect(width).toBe(VIEWPORT_CONFIG.tilesX * tileSize);
        expect(height).toBe(VIEWPORT_CONFIG.tilesY * tileSize);
        // キャンバスサイズは元の利用可能領域以下（クランプ前提を除く）
        if (tileSize > VIEWPORT_CONFIG.minTileSize) {
          expect(width).toBeLessThanOrEqual(w);
          expect(height).toBeLessThanOrEqual(h);
        }
      }
    });
  });
});

describe('画面の幅に合わせたタイル数', () => {
  it('スマホの縦画面では横のタイル数を減らし、1マスを大きく見せる', () => {
    const tiles = getViewportTiles(390);
    expect(tiles).toEqual({ tilesX: 11, tilesY: 11 });
    expect(calculateTileSize(390, 500, tiles)).toBe(35);
    expect(getViewportTiles(1040)).toBe(VIEWPORT_CONFIG);
  });

  it('カメラとビューポートの原点は、タイル数が変わっても一致する', () => {
    const tiles = getViewportTiles(390);
    const player = { x: 20, y: 20 };
    const { x, y } = calculateViewport(player, 60, 60, 35, tiles);
    expect(calculateCameraOrigin(player, 60, 60, tiles)).toEqual({ x, y });
  });
});
